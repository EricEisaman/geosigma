import type {
  CatalogAccessKind,
  CatalogCategory,
  CatalogEntry,
  CatalogFormat,
  CatalogGeometryKind,
  CatalogLicense,
  CatalogSource,
  DeclaredExtent,
  GeometryField,
  SchemaField,
} from "./data-catalog";
import {
  validateDatasetExploration,
  validateDatasetFacets,
  type DatasetExploration,
  type DatasetFacet,
  type DatasetFilter,
} from "./dataset-exploration";

export type DatasetPointGeometry = {
  readonly type: "Point";
  readonly coordinates: readonly [number, number];
};

export type DatasetValue =
  | string
  | number
  | boolean
  | null
  | DatasetPointGeometry;

export type DatasetRow = Readonly<
  Record<string, DatasetValue>
>;

export type DatasetPoint = {
  readonly longitude: number;
  readonly latitude: number;
};

export type DatasetRowsValidation =
  | {
      readonly ok: true;
      readonly rows: readonly DatasetRow[];
      readonly points: readonly DatasetPoint[];
      readonly extent: DeclaredExtent;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export type DatasetPreview = {
  readonly catalogEntryId: string;
  readonly manifestRevision: number;
  readonly fetchedAt: string;
  readonly totalRowCount: number;
  readonly filteredRowCount: number;
  readonly fetchedBytes: number;
  readonly exploration: DatasetExploration;
  readonly facets: readonly DatasetFacet[];
  readonly rows: readonly DatasetRow[];
  readonly samplePoints: readonly DatasetPoint[];
  readonly extent: DeclaredExtent | null;
  readonly nextPageCursor: string | null;
  readonly fullPinBlocker: string | null;
  readonly filteredPinBlocker: string | null;
};

export type DatasetPreviewInput = {
  readonly fetchedAt: string;
  readonly totalRowCount: number;
  readonly filteredRowCount: number;
  readonly fetchedBytes: number;
  readonly exploration: unknown;
  readonly facets: unknown;
  readonly rows: unknown;
  readonly points: unknown;
  readonly nextPageCursor: unknown;
};

export type DatasetPreviewResult =
  | {
      readonly ok: true;
      readonly value: DatasetPreview;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export type SnapshotProvenance = {
  readonly catalogEntryId: string;
  readonly manifestRevision: number;
  readonly title: string;
  readonly provider: string;
  readonly creators: readonly string[];
  readonly homepage: string;
  readonly license: CatalogLicense;
  readonly attribution: string;
  readonly termsUrl: string;
  readonly source: CatalogSource;
  readonly sourceChecksum: string | null;
  readonly explorationFilters: readonly DatasetFilter[];
};

export type SnapshotArtifact = {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly catalogEntryId: string;
  readonly manifestRevision: number;
  readonly title: string;
  readonly category: CatalogCategory;
  readonly accessKind: CatalogAccessKind;
  readonly format: CatalogFormat;
  readonly geometryKind: CatalogGeometryKind;
  readonly schema: readonly SchemaField[];
  readonly rows: readonly DatasetRow[];
  readonly geometry: GeometryField;
  readonly provenance: SnapshotProvenance;
  readonly fetchedAt: string;
  readonly extent: DeclaredExtent;
  readonly featureCount: number;
  readonly fetchedBytes: number;
  readonly contentHash: string;
};

export type SnapshotInput = {
  readonly id: string;
  readonly fetchedAt: string;
  readonly fetchedBytes: number;
  readonly rows: unknown;
  readonly contentHash: string;
  readonly explorationFilters: unknown;
};

export type SnapshotResult =
  | {
      readonly ok: true;
      readonly value: SnapshotArtifact;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export type SnapshotMetadata = {
  readonly id: string;
  readonly catalogEntryId: string;
  readonly manifestRevision: number;
  readonly title: string;
  readonly category: CatalogCategory;
  readonly format: CatalogFormat;
  readonly geometryKind: CatalogGeometryKind;
  readonly featureCount: number;
  readonly extent: DeclaredExtent;
  readonly fetchedAt: string;
  readonly fetchedBytes: number;
  readonly storedBytes: number | null;
  readonly contentHash: string;
  readonly licenseSpdxId: string | null;
  readonly attribution: string;
};

export type SnapshotReference = {
  readonly snapshotId: string;
  readonly contentHash: string;
  readonly catalogEntryId: string;
};

export type ClearanceLevel =
  | "preview-cache"
  | "fetched-data"
  | "designer-projects"
  | "all-local-data";

export type ClearanceImpact = {
  readonly level: ClearanceLevel;
  readonly removes: readonly string[];
  readonly keeps: readonly string[];
};

export type LocalDataSummary = {
  readonly previewCacheItems: number;
  readonly previewCacheBytes: number | null;
  readonly snapshotCount: number;
  readonly snapshotBytes: number | null;
  readonly designerProjectCount: number;
  readonly designerDraftCount: number;
  readonly catalogueMetadataCount: number;
  readonly designerBytes: number | null;
};

const maxRowErrors = 50;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isIsoTimestamp(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(
      value,
    ) && Number.isFinite(Date.parse(value))
  );
}

function isPointGeometry(
  value: unknown,
): value is DatasetPointGeometry {
  if (!isRecord(value) || value.type !== "Point") {
    return false;
  }
  const coordinates = value.coordinates;
  return (
    Array.isArray(coordinates) &&
    coordinates.length === 2 &&
    typeof coordinates[0] === "number" &&
    Number.isFinite(coordinates[0]) &&
    coordinates[0] >= -180 &&
    coordinates[0] <= 180 &&
    typeof coordinates[1] === "number" &&
    Number.isFinite(coordinates[1]) &&
    coordinates[1] >= -90 &&
    coordinates[1] <= 90
  );
}

function valueMatchesField(
  field: SchemaField,
  value: unknown,
): boolean {
  if (value === null) return field.nullable;
  switch (field.type) {
    case "string":
      return typeof value === "string";
    case "number":
      return (
        typeof value === "number" &&
        Number.isFinite(value)
      );
    case "integer":
      return (
        typeof value === "number" &&
        Number.isInteger(value)
      );
    case "boolean":
      return typeof value === "boolean";
    case "date":
      return (
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?)?$/.test(
          value,
        ) &&
        Number.isFinite(Date.parse(value))
      );
    case "geometry":
      return isPointGeometry(value);
  }
}

export function extentForPoints(
  points: readonly DatasetPoint[],
): DeclaredExtent | null {
  if (points.length === 0) return null;
  let minLongitude = points[0]?.longitude ?? 0;
  let maxLongitude = minLongitude;
  let minLatitude = points[0]?.latitude ?? 0;
  let maxLatitude = minLatitude;
  for (const point of points) {
    minLongitude = Math.min(minLongitude, point.longitude);
    maxLongitude = Math.max(maxLongitude, point.longitude);
    minLatitude = Math.min(minLatitude, point.latitude);
    maxLatitude = Math.max(maxLatitude, point.latitude);
  }
  return {
    minLongitude,
    minLatitude,
    maxLongitude,
    maxLatitude,
  };
}

export function sampleDatasetPoints(
  points: readonly DatasetPoint[],
  maxPoints: number,
): readonly DatasetPoint[] {
  if (points.length <= maxPoints) return [...points];
  const stride = Math.ceil(points.length / maxPoints);
  return points.filter(
    (_, index) => index % stride === 0,
  );
}

export function validateDatasetRows(
  entry: CatalogEntry,
  value: unknown,
): DatasetRowsValidation {
  if (!Array.isArray(value) || value.length === 0) {
    return {
      ok: false,
      errors: ["Dataset rows must be a non-empty array"],
    };
  }
  const errors: string[] = [];
  const points: DatasetPoint[] = [];
  const schemaNames = new Set(
    entry.schema.map((field) => field.name),
  );
  const addError = (error: string): void => {
    if (errors.length < maxRowErrors) errors.push(error);
  };

  for (
    let rowIndex = 0;
    rowIndex < value.length && errors.length < maxRowErrors;
    rowIndex += 1
  ) {
    const row = value[rowIndex];
    const label = "row " + String(rowIndex);
    if (!isRecord(row)) {
      addError(label + " must be an object");
      continue;
    }
    for (const field of entry.schema) {
      if (!Object.hasOwn(row, field.name)) {
        addError(label + " missing field " + field.name);
      } else if (!valueMatchesField(field, row[field.name])) {
        addError(
          label +
            " field " +
            field.name +
            " must be " +
            field.type +
            (field.nullable ? " or null" : ""),
        );
      }
    }
    for (const key of Object.keys(row)) {
      if (!schemaNames.has(key)) {
        addError(label + " has unknown field " + key);
      }
    }

    if (entry.geometryField.kind === "latitude-longitude") {
      const latitude =
        row[entry.geometryField.latitudeField];
      const longitude =
        row[entry.geometryField.longitudeField];
      if (
        typeof latitude !== "number" ||
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90
      ) {
        addError(label + " latitude is out of range");
      } else if (
        typeof longitude !== "number" ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        addError(label + " longitude is out of range");
      } else {
        points.push({ longitude, latitude });
      }
    } else if (
      entry.geometryField.kind === "geojson-geometry"
    ) {
      const geometry = row[entry.geometryField.field];
      if (isPointGeometry(geometry)) {
        points.push({
          longitude: geometry.coordinates[0],
          latitude: geometry.coordinates[1],
        });
      } else {
        addError(label + " geometry must be a Point");
      }
    } else {
      addError("Dataset geometry is not point geometry");
    }
  }

  if (errors.length >= maxRowErrors) {
    errors.push(
      "Dataset row validation stopped after " +
        String(maxRowErrors) +
        " errors",
    );
  }
  if (errors.length > 0) return { ok: false, errors };
  const extent = extentForPoints(points);
  if (extent === null) {
    return {
      ok: false,
      errors: ["Dataset has no point geometry"],
    };
  }
  return {
    ok: true,
    rows: value as readonly DatasetRow[],
    points,
    extent,
  };
}

function validateDatasetPoints(
  value: unknown,
  rowCount: number,
): {
  readonly points: readonly DatasetPoint[];
  readonly errors: readonly string[];
} {
  if (!Array.isArray(value)) {
    return {
      points: [],
      errors: ["Dataset points must be an array"],
    };
  }
  const errors: string[] = [];
  if (value.length !== rowCount) {
    errors.push(
      "Dataset point count must match row count",
    );
  }
  const points: DatasetPoint[] = [];
  for (
    let index = 0;
    index < value.length && errors.length < maxRowErrors;
    index += 1
  ) {
    const point = value[index];
    if (!isRecord(point)) {
      errors.push(
        "point " + String(index) + " must be an object",
      );
      continue;
    }
    const longitude = point.longitude;
    const latitude = point.latitude;
    if (
      typeof longitude !== "number" ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      typeof latitude !== "number" ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      errors.push(
        "point " + String(index) + " is out of range",
      );
      continue;
    }
    points.push({ longitude, latitude });
  }
  return { points, errors };
}

export function createDatasetPreview(
  entry: CatalogEntry,
  input: DatasetPreviewInput,
): DatasetPreviewResult {
  const errors: string[] = [];
  if (!isIsoTimestamp(input.fetchedAt)) {
    errors.push("preview fetchedAt must be an ISO timestamp");
  }
  const totalValid =
    Number.isInteger(input.totalRowCount) &&
    input.totalRowCount > 0;
  if (!totalValid) {
    errors.push(
      "preview totalRowCount must be a positive integer",
    );
  }
  const filteredValid =
    Number.isInteger(input.filteredRowCount) &&
    input.filteredRowCount >= 0 &&
    (!totalValid ||
      input.filteredRowCount <= input.totalRowCount);
  if (!filteredValid) {
    errors.push(
      "preview filteredRowCount must be between zero and totalRowCount",
    );
  }
  if (
    !Number.isInteger(input.fetchedBytes) ||
    input.fetchedBytes < 0
  ) {
    errors.push(
      "preview fetchedBytes must be a non-negative integer",
    );
  }
  let nextPageCursor: string | null = null;
  if (input.nextPageCursor !== null) {
    if (
      typeof input.nextPageCursor !== "string" ||
      input.nextPageCursor.length === 0 ||
      input.nextPageCursor.length > 500
    ) {
      errors.push("preview nextPageCursor is invalid");
    } else {
      nextPageCursor = input.nextPageCursor;
    }
  }

  const exploration = validateDatasetExploration(
    entry,
    input.exploration,
  );
  if (!exploration.ok) errors.push(...exploration.errors);
  const facets = exploration.ok
    ? validateDatasetFacets(
        entry,
        exploration.value,
        input.facets,
      )
    : null;
  if (facets !== null && !facets.ok) {
    errors.push(...facets.errors);
  }

  const maxPageRows = filteredValid
    ? Math.min(
        input.filteredRowCount,
        entry.snapshotPolicy.previewRows,
      )
    : 0;
  const pageRowCount = Array.isArray(input.rows)
    ? input.rows.length
    : -1;
  const validPageRowCount =
    filteredValid &&
    pageRowCount >= 0 &&
    pageRowCount <= maxPageRows &&
    (input.filteredRowCount > 0
      ? pageRowCount > 0
      : pageRowCount === 0) &&
    (input.filteredRowCount >
    entry.snapshotPolicy.previewRows
      ? nextPageCursor === null ||
        pageRowCount ===
          entry.snapshotPolicy.previewRows
      : pageRowCount === input.filteredRowCount);
  if (!validPageRowCount) {
    errors.push(
      "preview rows must contain a valid page of at most " +
        String(maxPageRows) +
        " rows",
    );
  }
  let previewRows: readonly DatasetRow[] = [];
  if (filteredValid && input.filteredRowCount > 0) {
    const rows = validateDatasetRows(entry, input.rows);
    if (rows.ok) {
      previewRows = rows.rows;
    } else {
      errors.push(...rows.errors);
    }
  }
  const points = validateDatasetPoints(
    input.points,
    filteredValid ? input.filteredRowCount : 0,
  );
  errors.push(...points.errors);
  const extent =
    filteredValid && input.filteredRowCount === 0
      ? null
      : extentForPoints(points.points);
  if (
    filteredValid &&
    input.filteredRowCount > 0 &&
    extent === null &&
    points.errors.length === 0
  ) {
    errors.push("preview has no point geometry");
  }
  if (
    errors.length > 0 ||
    !exploration.ok ||
    facets === null ||
    !facets.ok ||
    (input.filteredRowCount > 0 && extent === null)
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      catalogEntryId: entry.catalogEntryId,
      manifestRevision: entry.manifestRevision,
      fetchedAt: input.fetchedAt,
      totalRowCount: input.totalRowCount,
      filteredRowCount: input.filteredRowCount,
      fetchedBytes: input.fetchedBytes,
      exploration: exploration.value,
      facets: facets.value,
      rows: previewRows,
      samplePoints: sampleDatasetPoints(
        points.points,
        entry.snapshotPolicy.previewSamplePoints,
      ),
      extent,
      nextPageCursor,
      fullPinBlocker:
        input.totalRowCount > entry.snapshotPolicy.maxRows
          ? "Dataset has " +
            String(input.totalRowCount) +
            " rows, above the " +
            String(entry.snapshotPolicy.maxRows) +
            " row pin cap. Use filters and Pin filtered Dataset."
          : null,
      filteredPinBlocker:
        input.filteredRowCount === 0
          ? "No rows match the current filters."
          : input.filteredRowCount >
              entry.snapshotPolicy.maxRows
            ? "Filtered Dataset has " +
              String(input.filteredRowCount) +
              " rows, above the " +
              String(entry.snapshotPolicy.maxRows) +
              " row pin cap. Add filters before pinning."
            : null,
    },
  };
}

export function createSnapshotArtifact(
  entry: CatalogEntry,
  input: SnapshotInput,
): SnapshotResult {
  const errors: string[] = [];
  if (
    !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(input.id)
  ) {
    errors.push("Snapshot id is invalid");
  }
  if (!isIsoTimestamp(input.fetchedAt)) {
    errors.push("Snapshot fetchedAt must be an ISO timestamp");
  }
  if (
    !Number.isInteger(input.fetchedBytes) ||
    input.fetchedBytes <= 0
  ) {
    errors.push(
      "Snapshot fetchedBytes must be a positive integer",
    );
  } else if (
    input.fetchedBytes > entry.snapshotPolicy.maxFetchedBytes
  ) {
    errors.push(
      "Fetched payload has " +
        String(input.fetchedBytes) +
        " bytes, above the " +
        String(entry.snapshotPolicy.maxFetchedBytes) +
        " byte pin cap. Refine the Catalog Entry query before pinning.",
    );
  }
  if (!/^[0-9a-f]{64}$/.test(input.contentHash)) {
    errors.push(
      "Snapshot contentHash must be SHA-256 hex",
    );
  }
  const exploration = validateDatasetExploration(entry, {
    filters: input.explorationFilters,
    facetFields: [],
    sort: null,
    pageCursor: null,
  });
  if (!exploration.ok) errors.push(...exploration.errors);
  const explorationFilters = exploration.ok
    ? exploration.value.filters
    : [];
  if (
    Array.isArray(input.rows) &&
    input.rows.length > entry.snapshotPolicy.maxRows
  ) {
    errors.push(
      "Dataset has " +
        String(input.rows.length) +
        " rows, above the " +
        String(entry.snapshotPolicy.maxRows) +
        " row pin cap. Refine the Catalog Entry query before pinning.",
    );
  }
  const rows = validateDatasetRows(entry, input.rows);
  if (!rows.ok) errors.push(...rows.errors);
  if (errors.length > 0 || !rows.ok) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      id: input.id,
      catalogEntryId: entry.catalogEntryId,
      manifestRevision: entry.manifestRevision,
      title: entry.title,
      category: entry.category,
      accessKind: entry.accessKind,
      format: entry.format,
      geometryKind: entry.geometryKind,
      schema: entry.schema,
      rows: rows.rows,
      geometry: entry.geometryField,
      provenance: {
        catalogEntryId: entry.catalogEntryId,
        manifestRevision: entry.manifestRevision,
        title: entry.title,
        provider: entry.provider,
        creators: entry.creators,
        homepage: entry.homepage,
        license: entry.license,
        attribution: entry.attribution,
        termsUrl: entry.termsUrl,
        source: entry.source,
        sourceChecksum:
          entry.source.kind === "repository"
            ? entry.source.checksum
            : null,
        explorationFilters,
      },
      fetchedAt: input.fetchedAt,
      extent: rows.extent,
      featureCount: rows.rows.length,
      fetchedBytes: input.fetchedBytes,
      contentHash: input.contentHash,
    },
  };
}

export function snapshotMetadataFor(
  snapshot: SnapshotArtifact,
  storedBytes: number | null = null,
): SnapshotMetadata {
  return {
    id: snapshot.id,
    catalogEntryId: snapshot.catalogEntryId,
    manifestRevision: snapshot.manifestRevision,
    title: snapshot.title,
    category: snapshot.category,
    format: snapshot.format,
    geometryKind: snapshot.geometryKind,
    featureCount: snapshot.featureCount,
    extent: snapshot.extent,
    fetchedAt: snapshot.fetchedAt,
    fetchedBytes: snapshot.fetchedBytes,
    storedBytes,
    contentHash: snapshot.contentHash,
    licenseSpdxId: snapshot.provenance.license.spdxId,
    attribution: snapshot.provenance.attribution,
  };
}

export function snapshotReferenceFor(
  snapshot: SnapshotArtifact,
): SnapshotReference {
  return {
    snapshotId: snapshot.id,
    contentHash: snapshot.contentHash,
    catalogEntryId: snapshot.catalogEntryId,
  };
}

export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(
        "Canonical JSON rejects non-finite numbers",
      );
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return (
      "[" +
      value.map((item) => canonicalJson(item)).join(",") +
      "]"
    );
  }
  if (isRecord(value)) {
    const entries = Object.keys(value)
      .sort()
      .map((key) => {
        const item = value[key];
        if (item === undefined) {
          throw new Error(
            "Canonical JSON rejects undefined field " + key,
          );
        }
        return (
          JSON.stringify(key) + ":" + canonicalJson(item)
        );
      });
    return "{" + entries.join(",") + "}";
  }
  throw new Error("Canonical JSON rejects unsupported values");
}

export function snapshotHashInput(
  schema: readonly SchemaField[],
  rows: readonly DatasetRow[],
  geometry: GeometryField,
): string {
  return canonicalJson({ schema, rows, geometry });
}

export function clearanceImpact(
  level: ClearanceLevel,
): ClearanceImpact {
  const shell = [
    "app shell",
    "bundled Natural Earth basemap",
  ];
  switch (level) {
    case "preview-cache":
      return {
        level,
        removes: [
          "temporary preview rows",
          "search results",
          "sampled points",
        ],
        keeps: [
          "Snapshots",
          "Layer Projects",
          "Catalogue Metadata",
          ...shell,
        ],
      };
    case "fetched-data":
      return {
        level,
        removes: ["pinned Snapshots", "Dataset artifacts"],
        keeps: [
          "preview cache",
          "Layer Projects",
          "Catalogue Metadata",
          ...shell,
        ],
      };
    case "designer-projects":
      return {
        level,
        removes: [
          "Layer Projects",
          "drafts",
          "Catalogue Metadata",
        ],
        keeps: ["preview cache", "fetched Snapshots", ...shell],
      };
    case "all-local-data":
      return {
        level,
        removes: [
          "preview cache",
          "Snapshots",
          "Layer Projects",
          "drafts",
          "Catalogue Metadata",
        ],
        keeps: shell,
      };
  }
}

export function clearanceIsEmpty(
  level: ClearanceLevel,
  summary: LocalDataSummary,
): boolean {
  switch (level) {
    case "preview-cache":
      return summary.previewCacheItems === 0;
    case "fetched-data":
      return summary.snapshotCount === 0;
    case "designer-projects":
      return (
        summary.designerProjectCount === 0 &&
        summary.designerDraftCount === 0 &&
        summary.catalogueMetadataCount === 0
      );
    case "all-local-data":
      return (
        summary.previewCacheItems === 0 &&
        summary.snapshotCount === 0 &&
        summary.designerProjectCount === 0 &&
        summary.designerDraftCount === 0 &&
        summary.catalogueMetadataCount === 0
      );
  }
}
