import type {
  CatalogEntry,
  CatalogFieldPath,
} from "../model/data-catalog";
import type { DatasetExportLink } from "../model/data-state";
import type {
  DatasetRow,
  DatasetValue,
} from "../model/dataset";
import type {
  DatasetExploration,
  DatasetFilter,
} from "../model/dataset-exploration";
import {
  coerceJsonValue,
  fetchDatasetText,
  locatedRowsFromRows,
  pinRowsFromLocatedRows,
  previewFromLocatedRows,
  rowsFromGeoJson,
  validExploration,
  validFilters,
  type LoadedLocatedDataset,
  type StaticUrlClientOptions,
  type StaticUrlPinRows,
  type StaticUrlPreviewResult,
  type StaticUrlResult,
} from "./static-url-client";

type JsonApiSource = Extract<
  CatalogEntry["source"],
  { readonly kind: "json-api" }
>;
type StacSource = Extract<
  CatalogEntry["source"],
  { readonly kind: "stac" }
>;

const maxCoercionErrors = 20;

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

function checkBytes(
  entry: CatalogEntry,
  bytes: number,
  label: string,
): StaticUrlResult<number> {
  if (bytes > entry.snapshotPolicy.maxFetchedBytes) {
    return fail([
      label +
        " payload is " +
        String(bytes) +
        " bytes, above the " +
        String(entry.snapshotPolicy.maxFetchedBytes) +
        " byte cap.",
    ]);
  }
  return { ok: true, value: bytes };
}

function rowsFromRecords(
  entry: CatalogEntry,
  records: readonly Record<string, unknown>[],
  fieldPaths: readonly CatalogFieldPath[] | undefined,
  label: string,
): StaticUrlResult<readonly DatasetRow[]> {
  if (records.length === 0) {
    return fail([label + " response has no rows"]);
  }
  const pathByField = new Map(
    (fieldPaths ?? []).map((item) => [
      item.field,
      item.path,
    ]),
  );
  const errors: string[] = [];
  const rows: DatasetRow[] = [];
  for (
    let rowIndex = 0;
    rowIndex < records.length &&
    errors.length < maxCoercionErrors;
    rowIndex += 1
  ) {
    const record = records[rowIndex] ?? {};
    const row: Record<string, DatasetValue> = {};
    for (const field of entry.schema) {
      const fieldPath = pathByField.get(field.name);
      const raw =
        fieldPath !== undefined
          ? valueAtPath(record, fieldPath)
          : record[field.name];
      const coerced = coerceJsonValue(field, raw);
      if (!coerced.ok) {
        if (errors.length < maxCoercionErrors) {
          errors.push(
            "row " +
              String(rowIndex) +
              " field " +
              field.name +
              " " +
              coerced.error,
          );
        }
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

function locatedFromRows(
  entry: CatalogEntry,
  rows: StaticUrlResult<readonly DatasetRow[]>,
  fetchedBytes: number,
  label: string,
): StaticUrlResult<LoadedLocatedDataset> {
  if (!rows.ok) return rows;
  const located = locatedRowsFromRows(
    entry,
    rows.value,
    label,
  );
  if (!located.ok) return located;
  return {
    ok: true,
    value: {
      locatedRows: located.value,
      fetchedBytes,
    },
  };
}

async function loadGeoJsonFeatures(
  entry: CatalogEntry,
  source: Extract<
    JsonApiSource,
    { readonly adapter: "geojson-features" }
  >,
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<LoadedLocatedDataset>> {
  const label = "JSON API Dataset";
  const fetched = await fetchDatasetText(
    source.endpoint,
    options,
    label,
  );
  if (!fetched.ok) return fetched;
  const bytes = checkBytes(
    entry,
    fetched.value.bytes,
    label,
  );
  if (!bytes.ok) return bytes;
  const rows = rowsFromGeoJson(
    entry,
    fetched.value.text,
    {
      fieldPaths: source.fieldPaths,
      validPointsOnly:
        source.geometrySelection === "valid-points",
      label: "JSON API GeoJSON",
    },
  );
  return locatedFromRows(
    entry,
    rows,
    fetched.value.bytes,
    label,
  );
}

function paginatedUrl(
  source: Extract<
    JsonApiSource,
    { readonly adapter: "paginated-rows" }
  >,
  offset: number,
): string {
  const url = new URL(source.endpoint);
  for (const parameter of source.query) {
    url.searchParams.append(
      parameter.name,
      parameter.value,
    );
  }
  url.searchParams.set(
    source.limitParameter,
    String(source.pageSize),
  );
  url.searchParams.set(
    source.offsetParameter,
    String(offset),
  );
  return url.href;
}

async function loadPaginatedRows(
  entry: CatalogEntry,
  source: Extract<
    JsonApiSource,
    { readonly adapter: "paginated-rows" }
  >,
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<LoadedLocatedDataset>> {
  const label = "JSON API Dataset";
  const records: Record<string, unknown>[] = [];
  let fetchedBytes = 0;
  let totalCount: number | null = null;
  let offset = 0;
  while (totalCount === null || offset < totalCount) {
    const fetched = await fetchDatasetText(
      paginatedUrl(source, offset),
      options,
      label,
    );
    if (!fetched.ok) return fetched;
    fetchedBytes += fetched.value.bytes;
    const bytes = checkBytes(entry, fetchedBytes, label);
    if (!bytes.ok) return bytes;
    let payload: unknown;
    try {
      payload = JSON.parse(fetched.value.text) as unknown;
    } catch {
      return fail([label + " response is not valid JSON"]);
    }
    const count = valueAtPath(payload, source.countPath);
    const results = valueAtPath(
      payload,
      source.resultsPath,
    );
    if (
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 0 ||
      !Array.isArray(results)
    ) {
      return fail([
        label +
          " response is missing its count or results array",
      ]);
    }
    if (totalCount === null) {
      totalCount = count;
      if (count > entry.snapshotPolicy.maxRows) {
        return fail([
          label +
            " has " +
            String(count) +
            " rows, above the " +
            String(entry.snapshotPolicy.maxRows) +
            " row cap.",
        ]);
      }
      if (count === 0) {
        return fail([label + " response has no rows"]);
      }
    }
    if (results.length === 0) {
      return fail([
        label +
          " response ended before its declared count",
      ]);
    }
    for (const result of results) {
      if (!isRecord(result)) {
        return fail([
          label + " results must be objects",
        ]);
      }
      records.push(result);
    }
    offset += results.length;
  }
  const rows = rowsFromRecords(
    entry,
    records,
    source.fieldPaths,
    label,
  );
  return locatedFromRows(
    entry,
    rows,
    fetchedBytes,
    label,
  );
}

function stacItemRecord(
  source: StacSource,
  item: Record<string, unknown>,
  itemUrl: string,
): Record<string, unknown> | null {
  const properties = isRecord(item.properties)
    ? item.properties
    : {};
  const assets = isRecord(item.assets) ? item.assets : {};
  const asset = assets[source.assetKey];
  if (!isRecord(asset) || typeof asset.href !== "string") {
    return null;
  }
  const bbox = Array.isArray(item.bbox) ? item.bbox : [];
  const west = bbox[0];
  const south = bbox[1];
  const east = bbox[2];
  const north = bbox[3];
  const roles = Array.isArray(asset.roles)
    ? asset.roles.filter(
        (role): role is string =>
          typeof role === "string",
      )
    : [];
  return {
    id: item.id,
    title: item.title ?? item.id,
    collection: item.collection ?? properties.collection,
    startDatetime: properties.start_datetime,
    endDatetime: properties.end_datetime,
    cogLevel: properties["je:cog_level"],
    west,
    south,
    east,
    north,
    centerLongitude:
      typeof west === "number" &&
      typeof east === "number"
        ? (west + east) / 2
        : undefined,
    centerLatitude:
      typeof south === "number" &&
      typeof north === "number"
        ? (south + north) / 2
        : undefined,
    assetKey: source.assetKey,
    assetTitle: asset.title,
    assetType: asset.type,
    assetRoles:
      roles.length > 0 ? roles.join(", ") : undefined,
    assetHref: new URL(asset.href, itemUrl).href,
    itemUrl,
  };
}

async function loadStac(
  entry: CatalogEntry,
  source: StacSource,
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<LoadedLocatedDataset>> {
  const label = "STAC Dataset";
  const records: Record<string, unknown>[] = [];
  const visited = new Set<string>();
  let frontier: readonly {
    readonly url: string;
    readonly depth: number;
  }[] = [{ url: source.catalogUrl, depth: 0 }];
  let documents = 0;
  let fetchedBytes = 0;
  while (frontier.length > 0) {
    const next: { url: string; depth: number }[] = [];
    for (
      let start = 0;
      start < frontier.length;
      start += source.concurrency
    ) {
      const batch = frontier.slice(
        start,
        start + source.concurrency,
      );
      const fetchedBatch = await Promise.all(
        batch.map(async (node) => ({
          node,
          fetched: await fetchDatasetText(
            node.url,
            options,
            label,
          ),
        })),
      );
      for (const { node, fetched } of fetchedBatch) {
        if (!fetched.ok) return fetched;
        documents += 1;
        if (documents > source.maxDocuments) {
          return fail([
            label +
              " traversal exceeds " +
              String(source.maxDocuments) +
              " documents.",
          ]);
        }
        fetchedBytes += fetched.value.bytes;
        const bytes = checkBytes(
          entry,
          fetchedBytes,
          label,
        );
        if (!bytes.ok) return bytes;
        let doc: unknown;
        try {
          doc = JSON.parse(fetched.value.text) as unknown;
        } catch {
          return fail([
            label + " document is not valid JSON: " +
              node.url,
          ]);
        }
        if (!isRecord(doc)) {
          return fail([
            label + " document must be an object: " +
              node.url,
          ]);
        }
        if (doc.type === "Feature") {
          const record = stacItemRecord(
            source,
            doc,
            node.url,
          );
          if (record === null) {
            return fail([
              label +
                " item is missing asset " +
                source.assetKey +
                ": " +
                node.url,
            ]);
          }
          records.push(record);
          continue;
        }
        const links = Array.isArray(doc.links)
          ? doc.links
          : [];
        for (const link of links) {
          if (
            !isRecord(link) ||
            (link.rel !== "child" &&
              link.rel !== "item") ||
            typeof link.href !== "string"
          ) {
            continue;
          }
          if (node.depth + 1 > source.maxDepth) {
            return fail([
              label +
                " traversal exceeds depth " +
                String(source.maxDepth) +
                ".",
            ]);
          }
          const childUrl = new URL(
            link.href,
            node.url,
          ).href;
          if (!visited.has(childUrl)) {
            visited.add(childUrl);
            next.push({
              url: childUrl,
              depth: node.depth + 1,
            });
          }
        }
      }
    }
    frontier = next;
  }
  const rows = rowsFromRecords(
    entry,
    records,
    undefined,
    label,
  );
  return locatedFromRows(
    entry,
    rows,
    fetchedBytes,
    label,
  );
}

async function loadAdapterDataset(
  entry: CatalogEntry,
  options: StaticUrlClientOptions,
): Promise<StaticUrlResult<LoadedLocatedDataset>> {
  const source = entry.source;
  if (source.kind === "json-api") {
    return source.adapter === "geojson-features"
      ? loadGeoJsonFeatures(entry, source, options)
      : loadPaginatedRows(entry, source, options);
  }
  if (source.kind === "stac") {
    return loadStac(entry, source, options);
  }
  return fail([
    "Catalog Entry is not an adapter Dataset: " +
      entry.catalogEntryId,
  ]);
}

export function adapterExportLinks(
  entry: CatalogEntry,
): readonly DatasetExportLink[] {
  const source = entry.source;
  if (source.kind === "json-api") {
    return source.adapter === "geojson-features"
      ? [
          {
            label: "GeoJSON API endpoint (all rows)",
            url: source.endpoint,
          },
        ]
      : [
          {
            label: "JSON API endpoint (first page)",
            url: paginatedUrl(source, 0),
          },
        ];
  }
  if (source.kind === "stac") {
    return [
      { label: "STAC catalog", url: source.catalogUrl },
      {
        label: "STAC collection",
        url: source.collectionUrl,
      },
    ];
  }
  throw new Error(
    "Catalog Entry is not an adapter Dataset: " +
      entry.catalogEntryId,
  );
}

export async function fetchAdapterPreview(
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
  const loaded = await loadAdapterDataset(entry, options);
  if (!loaded.ok) return loaded;
  return previewFromLocatedRows(
    entry,
    explorationInput,
    loaded.value,
    options,
    adapterExportLinks(entry),
  );
}

export async function fetchAdapterPinRows(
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
  const loaded = await loadAdapterDataset(entry, options);
  if (!loaded.ok) return loaded;
  return pinRowsFromLocatedRows(
    entry,
    filtersInput,
    loaded.value,
    options,
  );
}
