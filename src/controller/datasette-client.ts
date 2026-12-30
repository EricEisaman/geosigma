import type { CatalogEntry } from "../model/data-catalog";
import {
  createDatasetPreview,
  type DatasetPoint,
  type DatasetPreview,
} from "../model/dataset";
import {
  validateDatasetExploration,
  type DatasetExploration,
  type DatasetFacet,
  type DatasetFilter,
} from "../model/dataset-exploration";

export type DatasetteResponse = {
  readonly ok: boolean;
  readonly status: number;
  text(): Promise<string>;
};

export type DatasetteFetch = (
  url: string,
  init?: { readonly signal?: AbortSignal },
) => Promise<DatasetteResponse>;

export type DatasetteProgress = {
  readonly phase: "preview-points" | "pin-rows";
  readonly rowsFetched: number;
  readonly totalRows: number;
  readonly fetchedBytes: number;
};

export type DatasetteClientOptions = {
  readonly fetch: DatasetteFetch;
  readonly signal?: AbortSignal;
  readonly now?: () => Date;
  readonly onProgress?: (
    progress: DatasetteProgress,
  ) => void;
};

export type DatasetteResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export type DatasetteExportUrls = {
  readonly htmlTable: string;
  readonly csvAllMatching: string;
  readonly jsonCurrentPage: string;
};

export type DatasettePreviewResult = {
  readonly preview: DatasetPreview;
  readonly exportUrls: DatasetteExportUrls;
};

export type DatasettePinRows = {
  readonly rows: readonly Record<string, unknown>[];
  readonly rowCount: number;
  readonly fetchedBytes: number;
  readonly fetchedAt: string;
  readonly explorationFilters: readonly DatasetFilter[];
};

type DatasetteSource = Extract<
  CatalogEntry["source"],
  { readonly kind: "datasette" }
>;

type ParsedPage = {
  readonly rows: readonly Record<string, unknown>[];
  readonly filteredRowCount: number;
  readonly nextPageCursor: string | null;
  readonly facets: readonly DatasetFacet[];
};

type FetchedJson = {
  readonly payload: unknown;
  readonly bytes: number;
};

const facetSize = 100;

function sourceFor(entry: CatalogEntry): DatasetteSource {
  if (entry.source.kind !== "datasette") {
    throw new Error(
      "Catalog Entry is not a Datasette Dataset: " +
        entry.catalogEntryId,
    );
  }
  return entry.source;
}

function validExploration(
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

function validFilters(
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

function baseUrl(
  entry: CatalogEntry,
  format: "json" | "csv" | "html",
): URL {
  const source = sourceFor(entry);
  const url = new URL(source.endpoint);
  if (!url.pathname.endsWith(".json")) {
    throw new Error(
      "Datasette endpoint must end in .json: " +
        source.endpoint,
    );
  }
  url.search = "";
  url.hash = "";
  if (format === "csv") {
    url.pathname = url.pathname.replace(/\.json$/, ".csv");
  } else if (format === "html") {
    url.pathname = url.pathname.replace(/\.json$/, "");
  }
  return url;
}

function appendColumns(
  url: URL,
  columns: readonly string[],
): void {
  for (const column of columns) {
    url.searchParams.append("_col", column);
  }
}

function appendFilters(
  url: URL,
  filters: readonly DatasetFilter[],
): void {
  for (const filter of filters) {
    if (filter.operator === "is-null") {
      url.searchParams.append(
        filter.field + "__isnull",
        "1",
      );
    } else if (filter.operator === "is-not-null") {
      url.searchParams.append(
        filter.field + "__notnull",
        "1",
      );
    } else {
      url.searchParams.append(
        filter.field + "__" + filter.operator,
        String(filter.value),
      );
    }
  }
}

function appendSort(
  url: URL,
  exploration: DatasetExploration,
): void {
  if (exploration.sort === null) return;
  url.searchParams.set(
    exploration.sort.direction === "desc"
      ? "_sort_desc"
      : "_sort",
    exploration.sort.field,
  );
}

function schemaColumns(
  entry: CatalogEntry,
): readonly string[] {
  return sourceFor(entry).queryTemplate.columns;
}

function geometryColumns(
  entry: CatalogEntry,
): readonly string[] {
  if (entry.geometryField.kind === "latitude-longitude") {
    return [
      entry.geometryField.latitudeField,
      entry.geometryField.longitudeField,
    ];
  }
  if (entry.geometryField.kind === "geojson-geometry") {
    return [entry.geometryField.field];
  }
  throw new Error(
    "Datasette preview requires point geometry: " +
      entry.catalogEntryId,
  );
}

export function datasettePreviewUrl(
  entry: CatalogEntry,
  explorationInput: DatasetExploration,
): string {
  const exploration = validExploration(
    entry,
    explorationInput,
  );
  const url = baseUrl(entry, "json");
  appendColumns(url, schemaColumns(entry));
  appendFilters(url, exploration.filters);
  for (const field of exploration.facetFields) {
    url.searchParams.append("_facet", field);
  }
  if (exploration.facetFields.length > 0) {
    url.searchParams.set("_facet_size", String(facetSize));
  }
  appendSort(url, exploration);
  url.searchParams.set(
    "_size",
    String(entry.snapshotPolicy.previewRows),
  );
  if (exploration.pageCursor !== null) {
    url.searchParams.set("_next", exploration.pageCursor);
  }
  url.searchParams.set("_labels", "off");
  url.searchParams.set("_nosuggest", "1");
  return url.toString();
}

export function datasetteCountUrl(
  entry: CatalogEntry,
  filtersInput: readonly DatasetFilter[] = [],
): string {
  const filters = validFilters(entry, filtersInput);
  const url = baseUrl(entry, "json");
  appendColumns(url, schemaColumns(entry).slice(0, 1));
  appendFilters(url, filters);
  url.searchParams.set("_size", "0");
  url.searchParams.set("_labels", "off");
  url.searchParams.set("_nofacet", "1");
  url.searchParams.set("_nosuggest", "1");
  return url.toString();
}

export function datasettePointsUrl(
  entry: CatalogEntry,
  explorationInput: DatasetExploration,
  pageCursor: string | null,
): string {
  const exploration = validExploration(
    entry,
    explorationInput,
  );
  const url = baseUrl(entry, "json");
  appendColumns(url, geometryColumns(entry));
  appendFilters(url, exploration.filters);
  appendSort(url, exploration);
  url.searchParams.set(
    "_size",
    String(sourceFor(entry).queryTemplate.pageSize),
  );
  if (pageCursor !== null) {
    url.searchParams.set("_next", pageCursor);
  }
  url.searchParams.set("_labels", "off");
  url.searchParams.set("_nofacet", "1");
  url.searchParams.set("_nosuggest", "1");
  return url.toString();
}

export function datasettePinUrl(
  entry: CatalogEntry,
  filtersInput: readonly DatasetFilter[],
  pageCursor: string | null,
): string {
  const filters = validFilters(entry, filtersInput);
  const url = baseUrl(entry, "json");
  appendColumns(url, schemaColumns(entry));
  appendFilters(url, filters);
  url.searchParams.set(
    "_size",
    String(sourceFor(entry).queryTemplate.pageSize),
  );
  if (pageCursor !== null) {
    url.searchParams.set("_next", pageCursor);
  }
  url.searchParams.set("_labels", "off");
  url.searchParams.set("_nofacet", "1");
  url.searchParams.set("_nosuggest", "1");
  return url.toString();
}

export function datasetteExportUrls(
  entry: CatalogEntry,
  explorationInput: DatasetExploration,
): DatasetteExportUrls {
  const exploration = validExploration(
    entry,
    explorationInput,
  );

  const html = baseUrl(entry, "html");
  appendColumns(html, schemaColumns(entry));
  appendFilters(html, exploration.filters);
  for (const field of exploration.facetFields) {
    html.searchParams.append("_facet", field);
  }
  appendSort(html, exploration);
  html.searchParams.set(
    "_size",
    String(entry.snapshotPolicy.previewRows),
  );
  if (exploration.pageCursor !== null) {
    html.searchParams.set("_next", exploration.pageCursor);
  }

  const csv = baseUrl(entry, "csv");
  appendColumns(csv, schemaColumns(entry));
  appendFilters(csv, exploration.filters);
  appendSort(csv, exploration);
  csv.searchParams.set("_stream", "on");
  csv.searchParams.set("_dl", "on");
  csv.searchParams.set("_labels", "off");

  const json = baseUrl(entry, "json");
  appendColumns(json, schemaColumns(entry));
  appendFilters(json, exploration.filters);
  appendSort(json, exploration);
  json.searchParams.set(
    "_size",
    String(entry.snapshotPolicy.previewRows),
  );
  if (exploration.pageCursor !== null) {
    json.searchParams.set("_next", exploration.pageCursor);
  }
  json.searchParams.set("_shape", "objects");
  json.searchParams.set("_labels", "off");
  json.searchParams.set("_nofacet", "1");
  json.searchParams.set("_nosuggest", "1");

  return {
    htmlTable: html.toString(),
    csvAllMatching: csv.toString(),
    jsonCurrentPage: json.toString(),
  };
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseFacets(
  payload: Record<string, unknown>,
  facetFields: readonly string[],
  errors: string[],
): readonly DatasetFacet[] {
  if (facetFields.length === 0) return [];
  const facetResults = payload.facet_results;
  if (!isRecord(facetResults)) {
    errors.push("Datasette response has no facet_results");
    return [];
  }
  const facets: DatasetFacet[] = [];
  for (const field of facetFields) {
    const facet = facetResults[field];
    if (
      !isRecord(facet) ||
      facet.name !== field ||
      !Array.isArray(facet.results) ||
      typeof facet.truncated !== "boolean"
    ) {
      errors.push(
        "Datasette facet result is invalid: " + field,
      );
      continue;
    }
    const values: DatasetFacet["values"][number][] = [];
    for (const item of facet.results) {
      if (
        !isRecord(item) ||
        !(
          item.value === null ||
          typeof item.value === "string" ||
          typeof item.value === "number" ||
          typeof item.value === "boolean"
        ) ||
        typeof item.count !== "number" ||
        !Number.isInteger(item.count) ||
        item.count <= 0 ||
        typeof item.selected !== "boolean"
      ) {
        errors.push(
          "Datasette facet value is invalid: " + field,
        );
        continue;
      }
      values.push({
        value: item.value,
        count: item.count,
        selected: item.selected,
      });
    }
    facets.push({
      field,
      values,
      truncated: facet.truncated,
    });
  }
  return facets;
}

function parsePage(
  entry: CatalogEntry,
  payload: unknown,
  expectedColumns: readonly string[],
  facetFields: readonly string[],
): DatasetteResult<ParsedPage> {
  const errors: string[] = [];
  if (!isRecord(payload)) {
    return {
      ok: false,
      errors: ["Datasette response must be an object"],
    };
  }
  const template = sourceFor(entry).queryTemplate;
  if (payload.database !== template.database) {
    errors.push("Datasette database does not match manifest");
  }
  if (payload.table !== template.table) {
    errors.push("Datasette table does not match manifest");
  }
  if (payload.truncated !== false) {
    errors.push("Datasette response is truncated");
  }
  const filteredRowCount =
    payload.filtered_table_rows_count;
  if (
    typeof filteredRowCount !== "number" ||
    !Number.isInteger(filteredRowCount) ||
    filteredRowCount < 0
  ) {
    errors.push(
      "Datasette filtered_table_rows_count is invalid",
    );
  }

  const columnsValue = payload.columns;
  const columns: string[] = [];
  if (!Array.isArray(columnsValue)) {
    errors.push("Datasette columns are invalid");
  } else {
    for (const column of columnsValue) {
      if (typeof column !== "string" || column === "") {
        errors.push("Datasette column name is invalid");
      } else if (columns.includes(column)) {
        errors.push(
          "Datasette column is duplicated: " + column,
        );
      } else {
        columns.push(column);
      }
    }
  }
  for (const column of expectedColumns) {
    if (!columns.includes(column)) {
      errors.push(
        "Datasette response is missing column: " + column,
      );
    }
  }
  for (const column of columns) {
    if (
      column !== "rowid" &&
      !expectedColumns.includes(column)
    ) {
      errors.push(
        "Datasette response has unexpected column: " +
          column,
      );
    }
  }

  const rows: Record<string, unknown>[] = [];
  if (!Array.isArray(payload.rows)) {
    errors.push("Datasette rows are invalid");
  } else {
    payload.rows.forEach((rowValue, rowIndex) => {
      if (
        !Array.isArray(rowValue) ||
        rowValue.length !== columns.length
      ) {
        errors.push(
          "Datasette row " +
            String(rowIndex) +
            " does not match columns",
        );
        return;
      }
      const row: Record<string, unknown> = {};
      for (const column of expectedColumns) {
        row[column] = rowValue[columns.indexOf(column)];
      }
      rows.push(row);
    });
  }

  let nextPageCursor: string | null = null;
  if (
    typeof payload.next === "string" ||
    typeof payload.next === "number"
  ) {
    nextPageCursor = String(payload.next);
    if (
      nextPageCursor.length === 0 ||
      nextPageCursor.length > 500
    ) {
      errors.push("Datasette next cursor is invalid");
    }
  } else if (payload.next !== null) {
    errors.push("Datasette next cursor is invalid");
  }

  const facets = parseFacets(payload, facetFields, errors);
  if (
    errors.length > 0 ||
    typeof filteredRowCount !== "number"
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      rows,
      filteredRowCount,
      nextPageCursor,
      facets,
    },
  };
}

async function fetchJson(
  url: string,
  options: DatasetteClientOptions,
): Promise<DatasetteResult<FetchedJson>> {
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
      return {
        ok: false,
        errors: [
          "Datasette request failed with HTTP " +
            String(response.status) +
            (detail === "" ? "" : ": " + detail),
        ],
      };
    }
    try {
      return {
        ok: true,
        value: {
          payload: JSON.parse(text) as unknown,
          bytes,
        },
      };
    } catch {
      return {
        ok: false,
        errors: ["Datasette response is not valid JSON"],
      };
    }
  } catch (error) {
    return {
      ok: false,
      errors: [
        error instanceof Error
          ? error.message
          : "Datasette request failed",
      ],
    };
  }
}

function pointsFromRows(
  entry: CatalogEntry,
  rows: readonly Record<string, unknown>[],
): DatasetteResult<readonly DatasetPoint[]> {
  const points: DatasetPoint[] = [];
  const errors: string[] = [];
  rows.forEach((row, index) => {
    if (entry.geometryField.kind === "latitude-longitude") {
      const latitude =
        row[entry.geometryField.latitudeField];
      const longitude =
        row[entry.geometryField.longitudeField];
      if (
        typeof latitude !== "number" ||
        !Number.isFinite(latitude) ||
        typeof longitude !== "number" ||
        !Number.isFinite(longitude)
      ) {
        errors.push(
          "Datasette point " +
            String(index) +
            " has invalid coordinates",
        );
        return;
      }
      points.push({ longitude, latitude });
      return;
    }
    if (entry.geometryField.kind === "geojson-geometry") {
      const geometry = row[entry.geometryField.field];
      if (
        !isRecord(geometry) ||
        geometry.type !== "Point" ||
        !Array.isArray(geometry.coordinates) ||
        geometry.coordinates.length !== 2 ||
        typeof geometry.coordinates[0] !== "number" ||
        typeof geometry.coordinates[1] !== "number"
      ) {
        errors.push(
          "Datasette point " +
            String(index) +
            " has invalid GeoJSON geometry",
        );
        return;
      }
      points.push({
        longitude: geometry.coordinates[0],
        latitude: geometry.coordinates[1],
      });
      return;
    }
    errors.push("Datasette Dataset has no point geometry");
  });
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, value: points };
}

export async function fetchDatasettePreview(
  entry: CatalogEntry,
  explorationInput: DatasetExploration,
  options: DatasetteClientOptions,
): Promise<DatasetteResult<DatasettePreviewResult>> {
  let exploration: DatasetExploration;
  try {
    exploration = validExploration(entry, explorationInput);
  } catch (error) {
    return {
      ok: false,
      errors: [
        error instanceof Error
          ? error.message
          : "Dataset exploration is invalid",
      ],
    };
  }

  const pagePromise = fetchJson(
    datasettePreviewUrl(entry, exploration),
    options,
  );
  const totalPromise =
    exploration.filters.length === 0
      ? Promise.resolve(null)
      : fetchJson(datasetteCountUrl(entry), options);
  const [pageFetched, totalFetched] = await Promise.all([
    pagePromise,
    totalPromise,
  ]);
  const errors: string[] = [];
  if (!pageFetched.ok) errors.push(...pageFetched.errors);
  if (totalFetched !== null && !totalFetched.ok) {
    errors.push(...totalFetched.errors);
  }
  if (!pageFetched.ok || errors.length > 0) {
    return { ok: false, errors };
  }

  const page = parsePage(
    entry,
    pageFetched.value.payload,
    schemaColumns(entry),
    exploration.facetFields,
  );
  if (!page.ok) return page;

  let totalRowCount = page.value.filteredRowCount;
  let fetchedBytes = pageFetched.value.bytes;
  if (totalFetched !== null && totalFetched.ok) {
    fetchedBytes += totalFetched.value.bytes;
    const total = parsePage(
      entry,
      totalFetched.value.payload,
      schemaColumns(entry).slice(0, 1),
      [],
    );
    if (!total.ok) return total;
    totalRowCount = total.value.filteredRowCount;
  }

  const filteredRowCount = page.value.filteredRowCount;
  if (filteredRowCount > entry.snapshotPolicy.maxRows) {
    return {
      ok: false,
      errors: [
        "Filtered Dataset has " +
          String(filteredRowCount) +
          " rows, above the " +
          String(entry.snapshotPolicy.maxRows) +
          " row preview point cap. Add filters before previewing points.",
      ],
    };
  }

  const points: DatasetPoint[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;
  while (points.length < filteredRowCount) {
    const fetched = await fetchJson(
      datasettePointsUrl(entry, exploration, cursor),
      options,
    );
    if (!fetched.ok) return fetched;
    fetchedBytes += fetched.value.bytes;
    const pointsPage = parsePage(
      entry,
      fetched.value.payload,
      geometryColumns(entry),
      [],
    );
    if (!pointsPage.ok) return pointsPage;
    if (
      pointsPage.value.filteredRowCount !== filteredRowCount
    ) {
      return {
        ok: false,
        errors: [
          "Datasette filtered row count changed during preview",
        ],
      };
    }
    const expectedRows = Math.min(
      sourceFor(entry).queryTemplate.pageSize,
      filteredRowCount - points.length,
    );
    if (pointsPage.value.rows.length !== expectedRows) {
      return {
        ok: false,
        errors: [
          "Datasette points page returned " +
            String(pointsPage.value.rows.length) +
            " rows, expected " +
            String(expectedRows),
        ],
      };
    }
    const pagePoints = pointsFromRows(
      entry,
      pointsPage.value.rows,
    );
    if (!pagePoints.ok) return pagePoints;
    points.push(...pagePoints.value);
    options.onProgress?.({
      phase: "preview-points",
      rowsFetched: points.length,
      totalRows: filteredRowCount,
      fetchedBytes,
    });
    if (points.length < filteredRowCount) {
      const next = pointsPage.value.nextPageCursor;
      if (next === null || seenCursors.has(next)) {
        return {
          ok: false,
          errors: [
            "Datasette points pagination ended early",
          ],
        };
      }
      seenCursors.add(next);
      cursor = next;
    } else if (pointsPage.value.nextPageCursor !== null) {
      return {
        ok: false,
        errors: [
          "Datasette points pagination has extra rows",
        ],
      };
    }
  }

  const preview = createDatasetPreview(entry, {
    fetchedAt: (options.now?.() ?? new Date()).toISOString(),
    totalRowCount,
    filteredRowCount,
    fetchedBytes,
    exploration,
    facets: page.value.facets,
    rows: page.value.rows,
    points,
    nextPageCursor: page.value.nextPageCursor,
  });
  if (!preview.ok) return preview;
  return {
    ok: true,
    value: {
      preview: preview.value,
      exportUrls: datasetteExportUrls(entry, exploration),
    },
  };
}

export async function fetchDatasettePinRows(
  entry: CatalogEntry,
  filtersInput: readonly DatasetFilter[],
  options: DatasetteClientOptions,
): Promise<DatasetteResult<DatasettePinRows>> {
  let filters: readonly DatasetFilter[];
  try {
    filters = validFilters(entry, filtersInput);
  } catch (error) {
    return {
      ok: false,
      errors: [
        error instanceof Error
          ? error.message
          : "Dataset filters are invalid",
      ],
    };
  }

  const countFetched = await fetchJson(
    datasetteCountUrl(entry, filters),
    options,
  );
  if (!countFetched.ok) return countFetched;
  let fetchedBytes = countFetched.value.bytes;
  const count = parsePage(
    entry,
    countFetched.value.payload,
    schemaColumns(entry).slice(0, 1),
    [],
  );
  if (!count.ok) return count;
  const rowCount = count.value.filteredRowCount;
  if (rowCount === 0) {
    return {
      ok: false,
      errors: ["No rows match the current filters."],
    };
  }
  if (rowCount > entry.snapshotPolicy.maxRows) {
    return {
      ok: false,
      errors: [
        "Dataset has " +
          String(rowCount) +
          " rows, above the " +
          String(entry.snapshotPolicy.maxRows) +
          " row pin cap. Add filters before pinning.",
      ],
    };
  }

  const rows: Record<string, unknown>[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;
  while (rows.length < rowCount) {
    const fetched = await fetchJson(
      datasettePinUrl(entry, filters, cursor),
      options,
    );
    if (!fetched.ok) return fetched;
    fetchedBytes += fetched.value.bytes;
    if (
      fetchedBytes > entry.snapshotPolicy.maxFetchedBytes
    ) {
      return {
        ok: false,
        errors: [
          "Dataset fetched payload is above the " +
            String(entry.snapshotPolicy.maxFetchedBytes) +
            " byte pin cap. Add filters before pinning.",
        ],
      };
    }
    const page = parsePage(
      entry,
      fetched.value.payload,
      schemaColumns(entry),
      [],
    );
    if (!page.ok) return page;
    if (page.value.filteredRowCount !== rowCount) {
      return {
        ok: false,
        errors: [
          "Datasette row count changed during pin fetch",
        ],
      };
    }
    const expectedRows = Math.min(
      sourceFor(entry).queryTemplate.pageSize,
      rowCount - rows.length,
    );
    if (page.value.rows.length !== expectedRows) {
      return {
        ok: false,
        errors: [
          "Datasette pin page returned " +
            String(page.value.rows.length) +
            " rows, expected " +
            String(expectedRows),
        ],
      };
    }
    rows.push(...page.value.rows);
    options.onProgress?.({
      phase: "pin-rows",
      rowsFetched: rows.length,
      totalRows: rowCount,
      fetchedBytes,
    });
    if (rows.length < rowCount) {
      const next = page.value.nextPageCursor;
      if (next === null || seenCursors.has(next)) {
        return {
          ok: false,
          errors: ["Datasette pin pagination ended early"],
        };
      }
      seenCursors.add(next);
      cursor = next;
    } else if (page.value.nextPageCursor !== null) {
      return {
        ok: false,
        errors: ["Datasette pin pagination has extra rows"],
      };
    }
  }

  return {
    ok: true,
    value: {
      rows,
      rowCount,
      fetchedBytes,
      fetchedAt: (
        options.now?.() ?? new Date()
      ).toISOString(),
      explorationFilters: filters,
    },
  };
}
