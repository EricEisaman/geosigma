import type {
  CatalogEntry,
  CatalogFieldPath,
  SchemaField,
} from "../model/data-catalog";
import type { DatasetExportLink } from "../model/data-state";
import {
  createDatasetPreview,
  validateDatasetRows,
  type DatasetPoint,
  type DatasetPreview,
  type DatasetRow,
  type DatasetValue,
} from "../model/dataset";
import {
  validateDatasetExploration,
  type DatasetExploration,
  type DatasetFacet,
  type DatasetFacetValue,
  type DatasetFilter,
  type DatasetFilterValue,
} from "../model/dataset-exploration";

export type StaticUrlResponse = {
  readonly ok: boolean;
  readonly status: number;
  text(): Promise<string>;
};

export type StaticUrlFetch = (
  url: string,
  init?: { readonly signal?: AbortSignal },
) => Promise<StaticUrlResponse>;

export type StaticUrlProgress = {
  readonly phase: "preview-points" | "pin-rows";
  readonly rowsFetched: number;
  readonly totalRows: number | null;
  readonly fetchedBytes: number;
};

export type StaticUrlClientOptions = {
  readonly fetch: StaticUrlFetch;
  readonly signal?: AbortSignal;
  readonly now?: () => Date;
  readonly onProgress?: (
    progress: StaticUrlProgress,
  ) => void;
};

export type StaticUrlResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export type StaticUrlPreviewResult = {
  readonly preview: DatasetPreview;
  readonly exportLinks: readonly DatasetExportLink[];
};

export type StaticUrlPinRows = {
  readonly rows: readonly Record<string, unknown>[];
  readonly rowCount: number;
  readonly fetchedBytes: number;
  readonly fetchedAt: string;
  readonly explorationFilters: readonly DatasetFilter[];
};

type StaticSource = Extract<
  CatalogEntry["source"],
  { readonly kind: "static-url" }
>;

type LocatedRow = {
  readonly row: DatasetRow;
  readonly point: DatasetPoint;
};

type LoadedDataset = {
  readonly locatedRows: readonly LocatedRow[];
  readonly fetchedBytes: number;
};

export type LocatedDatasetRow = LocatedRow;
export type LoadedLocatedDataset = LoadedDataset;

type CoercedValue =
  | {
      readonly ok: true;
      readonly value: DatasetValue;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

const facetSize = 100;
const maxCoercionErrors = 20;
const cursorPrefix = "static-offset:";
const numericPattern =
  /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const datePattern =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)?$/;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function fail<T>(
  errors: readonly string[],
): StaticUrlResult<T> {
  return { ok: false, errors };
}

function sourceFor(
  entry: CatalogEntry,
): StaticSource | null {
  return entry.source.kind === "static-url"
    ? entry.source
    : null;
}

export function validExploration(
  entry: CatalogEntry,
  exploration: DatasetExploration,
): DatasetExploration {
  const result = validateDatasetExploration(
    entry,
    exploration,
  );
  if (!result.ok) {
    throw new Error(result.errors.join("; "));
  }
  return result.value;
}

export function validFilters(
  entry: CatalogEntry,
  filters: readonly DatasetFilter[],
): readonly DatasetFilter[] {
  return validExploration(entry, {
    filters,
    facetFields: [],
    sort: null,
    pageCursor: null,
  }).filters;
}

export async function fetchDatasetText(
  url: string,
  options: StaticUrlClientOptions,
  label = "Static Dataset",
): Promise<
  StaticUrlResult<{
    readonly text: string;
    readonly bytes: number;
  }>
> {
  try {
    const response = await options.fetch(
      url,
      options.signal === undefined
        ? undefined
        : { signal: options.signal },
    );
    const text = await response.text();
    const bytes = new TextEncoder().encode(text).length;
    if (!response.ok) {
      const detail = text.trim().slice(0, 200);
      return fail([
        label + " request failed with HTTP " +
          String(response.status) +
          (detail === "" ? "" : ": " + detail),
      ]);
    }
    return { ok: true, value: { text, bytes } };
  } catch (error) {
    return fail([
      error instanceof Error
        ? error.message
        : label + " request failed",
    ]);
  }
}

function isDateValue(value: string): boolean {
  return (
    datePattern.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function coerceNumber(
  field: SchemaField,
  raw: string,
): CoercedValue {
  const text = raw.trim();
  if (!numericPattern.test(text)) {
    return {
      ok: false,
      error: "must be " + field.type,
    };
  }
  const value = Number(text);
  if (
    !Number.isFinite(value) ||
    (field.type === "integer" &&
      !Number.isInteger(value))
  ) {
    return {
      ok: false,
      error: "must be " + field.type,
    };
  }
  return { ok: true, value };
}

function coerceBooleanText(
  raw: string,
): CoercedValue {
  const text = raw.trim().toLowerCase();
  if (text === "true") return { ok: true, value: true };
  if (text === "false") return { ok: true, value: false };
  return { ok: false, error: "must be boolean" };
}

function coerceCsvValue(
  field: SchemaField,
  raw: string,
): CoercedValue {
  if (raw === "") {
    if (field.nullable) return { ok: true, value: null };
    if (field.type === "string") {
      return { ok: true, value: "" };
    }
    return {
      ok: false,
      error: "must be " + field.type,
    };
  }
  switch (field.type) {
    case "string":
      return { ok: true, value: raw };
    case "number":
    case "integer":
      return coerceNumber(field, raw);
    case "boolean":
      return coerceBooleanText(raw);
    case "date":
      return isDateValue(raw)
        ? { ok: true, value: raw }
        : { ok: false, error: "must be date" };
    case "geometry":
      return {
        ok: false,
        error: "cannot be provided by CSV",
      };
  }
}

export function coerceJsonValue(
  field: SchemaField,
  raw: unknown,
): CoercedValue {
  if (raw === undefined || raw === null) {
    return field.nullable
      ? { ok: true, value: null }
      : {
          ok: false,
          error:
            "must be " + field.type + ", not null",
        };
  }
  switch (field.type) {
    case "string":
      return typeof raw === "string"
        ? { ok: true, value: raw }
        : { ok: false, error: "must be string" };
    case "number":
    case "integer":
      if (typeof raw === "number") {
        return Number.isFinite(raw) &&
          (field.type === "number" ||
            Number.isInteger(raw))
          ? { ok: true, value: raw }
          : {
              ok: false,
              error: "must be " + field.type,
            };
      }
      return typeof raw === "string"
        ? coerceNumber(field, raw)
        : {
            ok: false,
            error: "must be " + field.type,
          };
    case "boolean":
      if (typeof raw === "boolean") {
        return { ok: true, value: raw };
      }
      return typeof raw === "string"
        ? coerceBooleanText(raw)
        : { ok: false, error: "must be boolean" };
    case "date":
      return typeof raw === "string" &&
        isDateValue(raw)
        ? { ok: true, value: raw }
        : { ok: false, error: "must be date" };
    case "geometry": {
      if (
        !isRecord(raw) ||
        raw.type !== "Point" ||
        !Array.isArray(raw.coordinates) ||
        raw.coordinates.length !== 2 ||
        typeof raw.coordinates[0] !== "number" ||
        !Number.isFinite(raw.coordinates[0]) ||
        typeof raw.coordinates[1] !== "number" ||
        !Number.isFinite(raw.coordinates[1])
      ) {
        return {
          ok: false,
          error: "must be a GeoJSON Point",
        };
      }
      return {
        ok: true,
        value: {
          type: "Point",
          coordinates: [
            raw.coordinates[0],
            raw.coordinates[1],
          ],
        },
      };
    }
  }
}

function parseCsv(
  input: string,
): StaticUrlResult<readonly (readonly string[])[]> {
  const text = input.startsWith("\uFEFF")
    ? input.slice(1)
    : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let mode:
    | "start-field"
    | "unquoted"
    | "quoted"
    | "quote-closed" = "start-field";
  let skipLf = false;

  const endField = (): void => {
    row.push(field);
    field = "";
    mode = "start-field";
  };
  const endRow = (): void => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? "";
    if (skipLf) {
      skipLf = false;
      if (char === "\n") continue;
    }
    if (mode === "quoted") {
      if (char === '"') {
        mode = "quote-closed";
      } else {
        field += char;
      }
      continue;
    }
    if (char === "\r" || char === "\n") {
      endRow();
      skipLf = char === "\r";
      continue;
    }
    if (char === ",") {
      endField();
      continue;
    }
    if (mode === "start-field" && char === '"') {
      mode = "quoted";
      continue;
    }
    if (mode === "quote-closed" && char === '"') {
      field += '"';
      mode = "quoted";
      continue;
    }
    if (char === '"') {
      return fail([
        "Static CSV record " +
          String(rows.length + 1) +
          " has a misplaced quote",
      ]);
    }
    if (mode === "quote-closed") {
      return fail([
        "Static CSV record " +
          String(rows.length + 1) +
          " has text after a closing quote",
      ]);
    }
    field += char;
    mode = "unquoted";
  }

  if (mode === "quoted") {
    return fail([
      "Static CSV record " +
        String(rows.length + 1) +
        " has an unterminated quoted field",
    ]);
  }
  if (mode !== "start-field" || row.length > 0) {
    endRow();
  }
  return { ok: true, value: rows };
}

function addCappedError(
  errors: string[],
  error: string,
): void {
  if (errors.length < maxCoercionErrors) {
    errors.push(error);
  }
}

function rowsFromCsv(
  entry: CatalogEntry,
  text: string,
): StaticUrlResult<readonly DatasetRow[]> {
  const parsed = parseCsv(text);
  if (!parsed.ok) return parsed;
  const records = parsed.value;
  const header = records[0];
  if (header === undefined) {
    return fail(["Static CSV response is empty"]);
  }
  if (records.length < 2) {
    return fail([
      "Static CSV response has no data rows",
    ]);
  }

  const errors: string[] = [];
  const columnIndex = new Map<string, number>();
  header.forEach((name, index) => {
    if (name === "") {
      addCappedError(
        errors,
        "Static CSV header column " +
          String(index) +
          " is empty",
      );
    } else if (columnIndex.has(name)) {
      addCappedError(
        errors,
        "Static CSV header column is duplicated: " +
          name,
      );
    } else {
      columnIndex.set(name, index);
    }
  });
  for (const field of entry.schema) {
    if (!columnIndex.has(field.name)) {
      addCappedError(
        errors,
        "Static CSV response is missing column: " +
          field.name,
      );
    }
  }
  if (errors.length > 0) return fail(errors);

  const rows: DatasetRow[] = [];
  for (
    let recordIndex = 1;
    recordIndex < records.length &&
    errors.length < maxCoercionErrors;
    recordIndex += 1
  ) {
    const record = records[recordIndex] ?? [];
    const rowIndex = recordIndex - 1;
    if (record.length !== header.length) {
      addCappedError(
        errors,
        "Static CSV row " +
          String(rowIndex) +
          " has " +
          String(record.length) +
          " cells, expected " +
          String(header.length),
      );
      continue;
    }
    const row: Record<string, DatasetValue> = {};
    for (const field of entry.schema) {
      const index = columnIndex.get(field.name);
      const raw =
        index === undefined ? "" : (record[index] ?? "");
      const coerced = coerceCsvValue(field, raw);
      if (!coerced.ok) {
        addCappedError(
          errors,
          "row " +
            String(rowIndex) +
            " field " +
            field.name +
            " " +
            coerced.error,
        );
      } else {
        row[field.name] = coerced.value;
      }
    }
    rows.push(row);
  }
  return errors.length > 0
    ? fail(errors)
    : { ok: true, value: rows };
}

function valueAtPath(
  root: unknown,
  path: string,
): unknown {
  let current: unknown = root;
  for (const segment of path.split(".")) {
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index)) return undefined;
      current = current[index];
    } else if (isRecord(current)) {
      current = current[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

function isValidPointGeometry(value: unknown): boolean {
  return (
    isRecord(value) &&
    value.type === "Point" &&
    Array.isArray(value.coordinates) &&
    value.coordinates.length === 2 &&
    typeof value.coordinates[0] === "number" &&
    Number.isFinite(value.coordinates[0]) &&
    value.coordinates[0] >= -180 &&
    value.coordinates[0] <= 180 &&
    typeof value.coordinates[1] === "number" &&
    Number.isFinite(value.coordinates[1]) &&
    value.coordinates[1] >= -90 &&
    value.coordinates[1] <= 90
  );
}

export type GeoJsonRowsOptions = {
  readonly fieldPaths?:
    | readonly CatalogFieldPath[]
    | undefined;
  readonly validPointsOnly?: boolean;
  readonly label?: string;
};

export function rowsFromGeoJson(
  entry: CatalogEntry,
  text: string,
  options: GeoJsonRowsOptions = {},
): StaticUrlResult<readonly DatasetRow[]> {
  const label = options.label ?? "Static GeoJSON";
  let payload: unknown;
  try {
    payload = JSON.parse(text) as unknown;
  } catch {
    return fail([label + " response is not valid JSON"]);
  }
  if (
    !isRecord(payload) ||
    payload.type !== "FeatureCollection" ||
    !Array.isArray(payload.features)
  ) {
    return fail([
      label + " response must be a FeatureCollection",
    ]);
  }
  if (payload.features.length === 0) {
    return fail([label + " response has no features"]);
  }
  const pathByField = new Map(
    (options.fieldPaths ?? []).map((item) => [
      item.field,
      item.path,
    ]),
  );

  const geometryFieldName =
    entry.geometryField.kind === "geojson-geometry"
      ? entry.geometryField.field
      : null;
  const errors: string[] = [];
  const rows: DatasetRow[] = [];
  for (
    let rowIndex = 0;
    rowIndex < payload.features.length &&
    errors.length < maxCoercionErrors;
    rowIndex += 1
  ) {
    const feature: unknown =
      payload.features[rowIndex];
    if (!isRecord(feature) || feature.type !== "Feature") {
      addCappedError(
        errors,
        "row " +
          String(rowIndex) +
          " must be a GeoJSON Feature",
      );
      continue;
    }
    const properties =
      feature.properties === null
        ? {}
        : isRecord(feature.properties)
          ? feature.properties
          : null;
    if (properties === null) {
      addCappedError(
        errors,
        "row " +
          String(rowIndex) +
          " properties must be an object or null",
      );
      continue;
    }
    if (
      options.validPointsOnly === true &&
      !isValidPointGeometry(feature.geometry)
    ) {
      continue;
    }
    const row: Record<string, DatasetValue> = {};
    for (const field of entry.schema) {
      const fieldPath = pathByField.get(field.name);
      const raw =
        fieldPath !== undefined
          ? valueAtPath(feature, fieldPath)
          : field.name === geometryFieldName
            ? feature.geometry
            : properties[field.name];
      const coerced = coerceJsonValue(field, raw);
      if (!coerced.ok) {
        addCappedError(
          errors,
          "row " +
            String(rowIndex) +
            " field " +
            field.name +
            " " +
            coerced.error,
        );
      } else {
        row[field.name] = coerced.value;
      }
    }
    rows.push(row);
  }
  if (rows.length === 0) {
    return fail([label + " response has no usable features"]);
  }
  return errors.length > 0
    ? fail(errors)
    : { ok: true, value: rows };
}

export function locatedRowsFromRows(
  entry: CatalogEntry,
  rows: readonly DatasetRow[],
  label = "Static Dataset",
): StaticUrlResult<readonly LocatedRow[]> {
  const validated = validateDatasetRows(entry, rows);
  if (!validated.ok) return validated;
  const locatedRows: LocatedRow[] = [];
  for (
    let index = 0;
    index < validated.rows.length;
    index += 1
  ) {
    const row = validated.rows[index];
    const point = validated.points[index];
    if (row === undefined || point === undefined) {
      return fail([label + " row validation lost a point"]);
    }
    locatedRows.push({ row, point });
  }
  return { ok: true, value: locatedRows };
}

async function loadDataset(
  entry: CatalogEntry,
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<LoadedDataset>> {
  const source = sourceFor(entry);
  if (source === null) {
    return fail([
      "Catalog Entry is not a static-url Dataset: " +
        entry.catalogEntryId,
    ]);
  }
  if (entry.format !== "csv" && entry.format !== "geojson") {
    return fail([
      "Static Dataset format is not supported: " +
        entry.format,
    ]);
  }
  const fetched = await fetchDatasetText(
    source.assetUrl,
    options,
  );
  if (!fetched.ok) return fetched;
  if (
    fetched.value.bytes >
    entry.snapshotPolicy.maxFetchedBytes
  ) {
    return fail([
      "Static Dataset payload is " +
        String(fetched.value.bytes) +
        " bytes, above the " +
        String(entry.snapshotPolicy.maxFetchedBytes) +
        " byte cap.",
    ]);
  }
  const rows =
    entry.format === "csv"
      ? rowsFromCsv(entry, fetched.value.text)
      : rowsFromGeoJson(entry, fetched.value.text);
  if (!rows.ok) return rows;
  const located = locatedRowsFromRows(entry, rows.value);
  if (!located.ok) return located;
  return {
    ok: true,
    value: {
      locatedRows: located.value,
      fetchedBytes: fetched.value.bytes,
    },
  };
}

function compareScalar(
  left: DatasetFilterValue,
  right: DatasetFilterValue,
): number {
  if (typeof left === "number" && typeof right === "number") {
    return left < right ? -1 : left > right ? 1 : 0;
  }
  if (
    typeof left === "boolean" &&
    typeof right === "boolean"
  ) {
    return left === right ? 0 : left ? 1 : -1;
  }
  const leftText = String(left);
  const rightText = String(right);
  return leftText < rightText
    ? -1
    : leftText > rightText
      ? 1
      : 0;
}

function matchesFilter(
  row: DatasetRow,
  filter: DatasetFilter,
): boolean {
  const value = row[filter.field] as DatasetFilterValue;
  switch (filter.operator) {
    case "exact":
      return value === filter.value;
    case "contains":
      return (
        typeof value === "string" &&
        typeof filter.value === "string" &&
        value
          .toLowerCase()
          .includes(filter.value.toLowerCase())
      );
    case "gt":
      return (
        value !== null &&
        filter.value !== null &&
        compareScalar(value, filter.value) > 0
      );
    case "gte":
      return (
        value !== null &&
        filter.value !== null &&
        compareScalar(value, filter.value) >= 0
      );
    case "lt":
      return (
        value !== null &&
        filter.value !== null &&
        compareScalar(value, filter.value) < 0
      );
    case "lte":
      return (
        value !== null &&
        filter.value !== null &&
        compareScalar(value, filter.value) <= 0
      );
    case "is-null":
      return value === null;
    case "is-not-null":
      return value !== null;
  }
}

function applyFilters(
  locatedRows: readonly LocatedRow[],
  filters: readonly DatasetFilter[],
): readonly LocatedRow[] {
  return locatedRows.filter((located) =>
    filters.every((filter) =>
      matchesFilter(located.row, filter),
    ),
  );
}

function buildFacets(
  exploration: DatasetExploration,
  filtered: readonly LocatedRow[],
): readonly DatasetFacet[] {
  return exploration.facetFields.map((field) => {
    const counts = new Map<
      string,
      { value: DatasetFilterValue; count: number }
    >();
    for (const located of filtered) {
      const value = located.row[
        field
      ] as DatasetFilterValue;
      const key = JSON.stringify(value);
      const existing = counts.get(key);
      if (existing === undefined) {
        counts.set(key, { value, count: 1 });
      } else {
        existing.count += 1;
      }
    }
    const values: DatasetFacetValue[] = [
      ...counts.values(),
    ]
      .sort((left, right) => {
        if (left.count !== right.count) {
          return right.count - left.count;
        }
        if (left.value === null) return 1;
        if (right.value === null) return -1;
        return compareScalar(left.value, right.value);
      })
      .slice(0, facetSize)
      .map((item) => ({
        value: item.value,
        count: item.count,
        selected:
          item.value === null
            ? exploration.filters.some(
                (filter) =>
                  filter.field === field &&
                  filter.operator === "is-null",
              )
            : exploration.filters.some(
                (filter) =>
                  filter.field === field &&
                  filter.operator === "exact" &&
                  filter.value === item.value,
              ),
      }));
    return {
      field,
      values,
      truncated: counts.size > facetSize,
    };
  });
}

function compareRowValues(
  left: DatasetValue,
  right: DatasetValue,
): number {
  if (left === null && right === null) return 0;
  if (left === null) return -1;
  if (right === null) return 1;
  if (
    typeof left === "object" ||
    typeof right === "object"
  ) {
    return 0;
  }
  return compareScalar(left, right);
}

function sortLocatedRows(
  locatedRows: readonly LocatedRow[],
  exploration: DatasetExploration,
): readonly LocatedRow[] {
  const sort = exploration.sort;
  if (sort === null) return [...locatedRows];
  const direction = sort.direction === "desc" ? -1 : 1;
  return locatedRows
    .map((located, index) => ({ located, index }))
    .sort((left, right) => {
      const compared = compareRowValues(
        left.located.row[sort.field] ?? null,
        right.located.row[sort.field] ?? null,
      );
      return compared !== 0
        ? compared * direction
        : left.index - right.index;
    })
    .map((item) => item.located);
}

function parsePageCursor(
  cursor: string | null,
  filteredRowCount: number,
  previewRows: number,
): StaticUrlResult<number> {
  if (cursor === null) return { ok: true, value: 0 };
  const match = /^static-offset:(0|[1-9]\d*)$/.exec(
    cursor,
  );
  if (match === null) {
    return fail([
      "Static Dataset page cursor is invalid",
    ]);
  }
  const offset = Number(match[1]);
  if (!Number.isSafeInteger(offset)) {
    return fail([
      "Static Dataset page cursor is invalid",
    ]);
  }
  if (filteredRowCount === 0) {
    return offset === 0
      ? { ok: true, value: 0 }
      : fail([
          "Static Dataset page cursor is beyond the filtered rows",
        ]);
  }
  if (offset >= filteredRowCount) {
    return fail([
      "Static Dataset page cursor is beyond the filtered rows",
    ]);
  }
  if (filteredRowCount <= previewRows && offset !== 0) {
    return fail([
      "Static Dataset page cursor is invalid for the filtered rows",
    ]);
  }
  return { ok: true, value: offset };
}

function nextPageCursor(
  offset: number,
  filteredRowCount: number,
  previewRows: number,
): string | null {
  const next = offset + previewRows;
  return next < filteredRowCount
    ? cursorPrefix + String(next)
    : null;
}

export function staticUrlExportLinks(
  entry: CatalogEntry,
): readonly DatasetExportLink[] {
  const source = sourceFor(entry);
  if (source === null) {
    throw new Error(
      "Catalog Entry is not a static-url Dataset: " +
        entry.catalogEntryId,
    );
  }
  const label =
    entry.format === "csv"
      ? "CSV source file (all rows)"
      : entry.format === "geojson"
        ? "GeoJSON source file (all rows)"
        : "Source file (all rows)";
  return [{ label, url: source.assetUrl }];
}

export function previewFromLocatedRows(
  entry: CatalogEntry,
  explorationInput: DatasetExploration,
  loaded: LoadedDataset,
  options: StaticUrlClientOptions,
  exportLinks: readonly DatasetExportLink[],
): StaticUrlResult<StaticUrlPreviewResult> {
  let exploration: DatasetExploration;
  try {
    exploration = validExploration(
      entry,
      explorationInput,
    );
  } catch (error) {
    return fail([
      error instanceof Error
        ? error.message
        : "Dataset exploration is invalid",
    ]);
  }
  const filtered = applyFilters(
    loaded.locatedRows,
    exploration.filters,
  );
  if (filtered.length > entry.snapshotPolicy.maxRows) {
    return fail([
      "Filtered Dataset has more than " +
        String(entry.snapshotPolicy.maxRows) +
        " rows, above the " +
        String(entry.snapshotPolicy.maxRows) +
        " row preview point cap. Add filters before previewing points.",
    ]);
  }

  const previewRows = entry.snapshotPolicy.previewRows;
  const offset = parsePageCursor(
    exploration.pageCursor,
    filtered.length,
    previewRows,
  );
  if (!offset.ok) return offset;

  const sorted = sortLocatedRows(filtered, exploration);
  const page = sorted.slice(
    offset.value,
    offset.value + previewRows,
  );
  options.onProgress?.({
    phase: "preview-points",
    rowsFetched: filtered.length,
    totalRows: filtered.length,
    fetchedBytes: loaded.fetchedBytes,
  });

  const preview = createDatasetPreview(entry, {
    fetchedAt: (
      options.now?.() ?? new Date()
    ).toISOString(),
    totalRowCount: loaded.locatedRows.length,
    filteredRowCount: filtered.length,
    fetchedBytes: loaded.fetchedBytes,
    exploration,
    facets: buildFacets(exploration, filtered),
    rows: page.map((located) => located.row),
    points: sorted.map((located) => located.point),
    nextPageCursor: nextPageCursor(
      offset.value,
      filtered.length,
      previewRows,
    ),
  });
  if (!preview.ok) return preview;
  return {
    ok: true,
    value: {
      preview: preview.value,
      exportLinks,
    },
  };
}

export async function fetchStaticUrlPreview(
  entry: CatalogEntry,
  explorationInput: DatasetExploration,
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<StaticUrlPreviewResult>> {
  try {
    validExploration(entry, explorationInput);
  } catch (error) {
    return fail([
      error instanceof Error
        ? error.message
        : "Dataset exploration is invalid",
    ]);
  }
  const loaded = await loadDataset(entry, options);
  if (!loaded.ok) return loaded;
  return previewFromLocatedRows(
    entry,
    explorationInput,
    loaded.value,
    options,
    staticUrlExportLinks(entry),
  );
}

export function pinRowsFromLocatedRows(
  entry: CatalogEntry,
  filtersInput: readonly DatasetFilter[],
  loaded: LoadedDataset,
  options: StaticUrlClientOptions,
): StaticUrlResult<StaticUrlPinRows> {
  let filters: readonly DatasetFilter[];
  try {
    filters = validFilters(entry, filtersInput);
  } catch (error) {
    return fail([
      error instanceof Error
        ? error.message
        : "Dataset filters are invalid",
    ]);
  }
  const filtered = applyFilters(
    loaded.locatedRows,
    filters,
  );
  if (filtered.length === 0) {
    return fail(["No rows match the current filters."]);
  }
  if (filtered.length > entry.snapshotPolicy.maxRows) {
    return fail([
      "Dataset has more than " +
        String(entry.snapshotPolicy.maxRows) +
        " rows, above the " +
        String(entry.snapshotPolicy.maxRows) +
        " row pin cap. Add filters before pinning.",
    ]);
  }

  options.onProgress?.({
    phase: "pin-rows",
    rowsFetched: filtered.length,
    totalRows: filtered.length,
    fetchedBytes: loaded.fetchedBytes,
  });
  return {
    ok: true,
    value: {
      rows: filtered.map((located) => ({
        ...located.row,
      })),
      rowCount: filtered.length,
      fetchedBytes: loaded.fetchedBytes,
      fetchedAt: (
        options.now?.() ?? new Date()
      ).toISOString(),
      explorationFilters: filters,
    },
  };
}

export async function fetchStaticUrlPinRows(
  entry: CatalogEntry,
  filtersInput: readonly DatasetFilter[],
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<StaticUrlPinRows>> {
  try {
    validFilters(entry, filtersInput);
  } catch (error) {
    return fail([
      error instanceof Error
        ? error.message
        : "Dataset filters are invalid",
    ]);
  }
  const loaded = await loadDataset(entry, options);
  if (!loaded.ok) return loaded;
  return pinRowsFromLocatedRows(
    entry,
    filtersInput,
    loaded.value,
    options,
  );
}
