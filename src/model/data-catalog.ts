export const catalogManifestSchemaVersion = 1;

export const alphaPinCaps = {
  maxFetchedBytes: 20_000_000,
  maxRows: 100_000,
  previewRows: 100,
  previewSamplePoints: 10_000,
} as const;

export type CatalogCategory =
  | "economic"
  | "finance"
  | "industrial"
  | "agricultural"
  | "language"
  | "natural-resource"
  | "other";

export type CatalogAccessKind =
  | "datasette-api"
  | "static-url"
  | "json-api"
  | "stac-api"
  | "repository-api";

export type CatalogFormat =
  | "datasette-json-rows"
  | "geojson"
  | "csv"
  | "json"
  | "stac-json";

export type CatalogGeometryKind =
  | "point"
  | "line"
  | "polygon"
  | "raster"
  | "grid"
  | "none";

export type LicenseFamily =
  | "CC0"
  | "PDDL"
  | "public-domain"
  | "CC-BY"
  | "CC-BY-SA"
  | "ODbL"
  | "MIT"
  | "Apache-2.0"
  | "custom"
  | "mixed";

export type CatalogLicense = {
  readonly family: LicenseFamily;
  readonly spdxId: string | null;
  readonly name: string;
  readonly url: string;
  readonly shareAlike: boolean;
  readonly explicitStatement?: string;
};

export type SchemaFieldType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "date"
  | "geometry";

export type SchemaField = {
  readonly name: string;
  readonly type: SchemaFieldType;
  readonly nullable: boolean;
  readonly unit: string | null;
};

export type GeometryField =
  | {
      readonly kind: "latitude-longitude";
      readonly latitudeField: string;
      readonly longitudeField: string;
    }
  | {
      readonly kind: "geojson-geometry";
      readonly field: string;
    }
  | {
      readonly kind: "none";
    };

export type DatasetteQueryTemplate = {
  readonly kind: "datasette-table";
  readonly database: string;
  readonly table: string;
  readonly columns: readonly string[];
  readonly pageSize: number;
};

export type CatalogQueryParameter = {
  readonly name: string;
  readonly value: string;
};

export type CatalogFieldPath = {
  readonly field: string;
  readonly path: string;
};

export type CatalogSource =
  | {
      readonly kind: "datasette";
      readonly endpoint: string;
      readonly metadataEndpoint: string;
      readonly queryTemplate: DatasetteQueryTemplate;
    }
  | {
      readonly kind: "static-url";
      readonly assetUrl: string;
    }
  | {
      readonly kind: "json-api";
      readonly adapter: "geojson-features";
      readonly endpoint: string;
      readonly geometrySelection: "valid-points";
      readonly fieldPaths?: readonly CatalogFieldPath[];
    }
  | {
      readonly kind: "json-api";
      readonly adapter: "paginated-rows";
      readonly endpoint: string;
      readonly query: readonly CatalogQueryParameter[];
      readonly resultsPath: string;
      readonly countPath: string;
      readonly pageSize: number;
      readonly limitParameter: string;
      readonly offsetParameter: string;
      readonly fieldPaths?: readonly CatalogFieldPath[];
    }
  | {
      readonly kind: "stac";
      readonly catalogUrl: string;
      readonly collectionUrl: string;
      readonly assetKey: string;
      readonly maxDocuments: number;
      readonly maxDepth: number;
      readonly concurrency: number;
    }
  | {
      readonly kind: "repository";
      readonly recordId: string;
      readonly versionDoi: string;
      readonly conceptDoi: string;
      readonly fileKey: string;
      readonly downloadUrl: string;
      readonly checksum: string;
    };

export type SnapshotPolicy = {
  readonly maxFetchedBytes: number;
  readonly maxRows: number;
  readonly previewRows: number;
  readonly previewSamplePoints: number;
};

export type DeclaredExtent = {
  readonly minLongitude: number;
  readonly minLatitude: number;
  readonly maxLongitude: number;
  readonly maxLatitude: number;
};

export type UpdateCadence =
  | "manual"
  | "daily"
  | "weekly"
  | "monthly"
  | "annual"
  | "unknown";

export type CatalogEntry = {
  readonly schemaVersion: 1;
  readonly manifestRevision: number;
  readonly catalogEntryId: string;
  readonly title: string;
  readonly category: CatalogCategory;
  readonly accessKind: CatalogAccessKind;
  readonly format: CatalogFormat;
  readonly geometryKind: CatalogGeometryKind;
  readonly provider: string;
  readonly creators: readonly string[];
  readonly homepage: string;
  readonly license: CatalogLicense;
  readonly attribution: string;
  readonly termsUrl: string;
  readonly source: CatalogSource;
  readonly schema: readonly SchemaField[];
  readonly geometryField: GeometryField;
  readonly timeField: string | null;
  readonly updateCadence: UpdateCadence;
  readonly snapshotPolicy: SnapshotPolicy;
  readonly declaredRowCount: number | null;
  readonly declaredExtent: DeclaredExtent | null;
  readonly suggestedFacetFields?: readonly string[];
};

export type CatalogEntryValidation =
  | {
      readonly ok: true;
      readonly value: CatalogEntry;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

const categories: readonly CatalogCategory[] = [
  "economic",
  "finance",
  "industrial",
  "agricultural",
  "language",
  "natural-resource",
  "other",
];

const accessKinds: readonly CatalogAccessKind[] = [
  "datasette-api",
  "static-url",
  "json-api",
  "stac-api",
  "repository-api",
];

const formats: readonly CatalogFormat[] = [
  "datasette-json-rows",
  "geojson",
  "csv",
  "json",
  "stac-json",
];

const geometryKinds: readonly CatalogGeometryKind[] = [
  "point",
  "line",
  "polygon",
  "raster",
  "grid",
  "none",
];

const licenseFamilies: readonly LicenseFamily[] = [
  "CC0",
  "PDDL",
  "public-domain",
  "CC-BY",
  "CC-BY-SA",
  "ODbL",
  "MIT",
  "Apache-2.0",
  "custom",
  "mixed",
];

const schemaFieldTypes: readonly SchemaFieldType[] = [
  "string",
  "number",
  "integer",
  "boolean",
  "date",
  "geometry",
];

const updateCadences: readonly UpdateCadence[] = [
  "manual",
  "daily",
  "weekly",
  "monthly",
  "annual",
  "unknown",
];

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasOnlyKeys(
  record: Record<string, unknown>,
  allowed: readonly string[],
  label: string,
  errors: string[],
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      errors.push(label + " has unknown field " + key);
    }
  }
}

function readString(
  record: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string | null {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(label + " must be a non-empty string");
    return null;
  }
  return value;
}

function readHttpsUrl(
  record: Record<string, unknown>,
  key: string,
  label: string,
  errors: string[],
): string | null {
  const value = readString(record, key, label, errors);
  if (value === null) return null;
  try {
    if (new URL(value).protocol !== "https:") {
      errors.push(label + " must use https");
      return null;
    }
  } catch {
    errors.push(label + " must be a valid https URL");
    return null;
  }
  return value;
}

function readEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  errors: string[],
): T | null {
  if (
    typeof value === "string" &&
    allowed.includes(value as T)
  ) {
    return value as T;
  }
  errors.push(label + " is not an allowed value");
  return null;
}

function readPositiveInteger(
  value: unknown,
  label: string,
  errors: string[],
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value <= 0
  ) {
    errors.push(label + " must be a positive integer");
    return null;
  }
  return value;
}

function validateLicense(
  value: unknown,
  errors: string[],
): void {
  if (!isRecord(value)) {
    errors.push("license must be an object");
    return;
  }
  hasOnlyKeys(
    value,
    [
      "family",
      "spdxId",
      "name",
      "url",
      "shareAlike",
      "explicitStatement",
    ],
    "license",
    errors,
  );
  const family = readEnum(
    value.family,
    licenseFamilies,
    "license.family",
    errors,
  );
  readString(value, "name", "license.name", errors);
  readHttpsUrl(value, "url", "license.url", errors);
  if (typeof value.shareAlike !== "boolean") {
    errors.push("license.shareAlike must be a boolean");
  }
  const spdxId = value.spdxId;
  if (spdxId !== null && typeof spdxId !== "string") {
    errors.push("license.spdxId must be a string or null");
  }
  const explicitStatement = value.explicitStatement;
  if (
    explicitStatement !== undefined &&
    (typeof explicitStatement !== "string" ||
      explicitStatement.trim() === "")
  ) {
    errors.push(
      "license.explicitStatement must be a non-empty string",
    );
  }
  if (family === null) return;

  const shareAlikeExpected =
    family === "CC-BY-SA" || family === "ODbL";
  if (value.shareAlike !== shareAlikeExpected) {
    errors.push(
      "license.shareAlike does not match license.family",
    );
  }
  if (
    family === "public-domain" ||
    family === "custom" ||
    family === "mixed"
  ) {
    if (spdxId !== null) {
      errors.push(family + " license.spdxId must be null");
    }
    if (typeof explicitStatement !== "string") {
      errors.push(
        family + " license requires explicitStatement",
      );
    }
    return;
  }
  if (explicitStatement !== undefined) {
    errors.push(
      "license.explicitStatement is public-domain, " +
        "custom, or mixed only",
    );
  }
  if (typeof spdxId !== "string") {
    errors.push("license.spdxId is required");
    return;
  }
  const spdxPatterns: Record<
    Exclude<
      LicenseFamily,
      "public-domain" | "custom" | "mixed"
    >,
    RegExp
  > = {
    CC0: /^CC0-1\.0$/,
    PDDL: /^PDDL-1\.0$/,
    "CC-BY": /^CC-BY-\d+\.\d+$/,
    "CC-BY-SA": /^CC-BY-SA-\d+\.\d+$/,
    ODbL: /^ODbL-1\.0$/,
    MIT: /^MIT$/,
    "Apache-2.0": /^Apache-2\.0$/,
  };
  if (!spdxPatterns[family].test(spdxId)) {
    errors.push(
      "license.spdxId does not match license.family",
    );
  }
}

function validateSchema(
  value: unknown,
  errors: string[],
): readonly SchemaField[] {
  if (!Array.isArray(value) || value.length === 0) {
    errors.push("schema must be a non-empty array");
    return [];
  }
  const fields: SchemaField[] = [];
  const names = new Set<string>();
  value.forEach((item, index) => {
    const label = "schema[" + String(index) + "]";
    if (!isRecord(item)) {
      errors.push(label + " must be an object");
      return;
    }
    hasOnlyKeys(
      item,
      ["name", "type", "nullable", "unit"],
      label,
      errors,
    );
    const name = readString(item, "name", label + ".name", errors);
    const type = readEnum(
      item.type,
      schemaFieldTypes,
      label + ".type",
      errors,
    );
    if (typeof item.nullable !== "boolean") {
      errors.push(label + ".nullable must be a boolean");
    }
    if (item.unit !== null && typeof item.unit !== "string") {
      errors.push(label + ".unit must be a string or null");
    }
    if (name !== null) {
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
        errors.push(label + ".name is not a valid field name");
      }
      if (names.has(name)) {
        errors.push("schema has duplicate field " + name);
      }
      names.add(name);
    }
    if (
      name !== null &&
      type !== null &&
      typeof item.nullable === "boolean" &&
      (item.unit === null || typeof item.unit === "string")
    ) {
      fields.push({
        name,
        type,
        nullable: item.nullable,
        unit: item.unit,
      });
    }
  });
  return fields;
}

function validateGeometryField(
  value: unknown,
  schema: readonly SchemaField[],
  format: CatalogFormat | null,
  errors: string[],
): void {
  if (!isRecord(value)) {
    errors.push("geometryField must be an object");
    return;
  }
  const kind = readEnum(
    value.kind,
    ["latitude-longitude", "geojson-geometry", "none"],
    "geometryField.kind",
    errors,
  );
  if (kind === null) return;
  if (kind === "none") {
    hasOnlyKeys(value, ["kind"], "geometryField", errors);
    errors.push("alpha Catalog Entry requires point geometry");
    return;
  }
  const byName = new Map(
    schema.map((field) => [field.name, field]),
  );
  if (kind === "latitude-longitude") {
    hasOnlyKeys(
      value,
      ["kind", "latitudeField", "longitudeField"],
      "geometryField",
      errors,
    );
    if (format === "geojson") {
      errors.push(
        "geojson geometryField must be geojson-geometry",
      );
    }
    for (const key of ["latitudeField", "longitudeField"]) {
      const fieldName = readString(
        value,
        key,
        "geometryField." + key,
        errors,
      );
      if (fieldName === null) continue;
      const field = byName.get(fieldName);
      if (field === undefined) {
        errors.push(
          "geometryField." +
            key +
            " is absent from schema: " +
            fieldName,
        );
      } else if (
        field.type !== "number" &&
        field.type !== "integer"
      ) {
        errors.push(
          "geometryField." + key + " must be numeric",
        );
      }
    }
    return;
  }
  hasOnlyKeys(
    value,
    ["kind", "field"],
    "geometryField",
    errors,
  );
  if (format !== null && format !== "geojson") {
    errors.push(
      "geojson-geometry geometryField requires geojson format",
    );
  }
  const fieldName = readString(
    value,
    "field",
    "geometryField.field",
    errors,
  );
  if (fieldName === null) return;
  const field = byName.get(fieldName);
  if (field === undefined) {
    errors.push(
      "geometryField.field is absent from schema: " + fieldName,
    );
  } else if (field.type !== "geometry") {
    errors.push("geometryField.field must have geometry type");
  }
}

function validateSource(
  value: unknown,
  accessKind: CatalogAccessKind | null,
  schema: readonly SchemaField[],
  errors: string[],
): void {
  if (!isRecord(value)) {
    errors.push("source must be an object");
    return;
  }
  const kind = readEnum(
    value.kind,
    [
      "datasette",
      "static-url",
      "json-api",
      "stac",
      "repository",
    ],
    "source.kind",
    errors,
  );
  if (kind === null) return;
  const expectedKind =
    accessKind === "datasette-api"
      ? "datasette"
      : accessKind === "static-url"
        ? "static-url"
        : accessKind === "json-api"
          ? "json-api"
          : accessKind === "stac-api"
            ? "stac"
            : accessKind === "repository-api"
              ? "repository"
              : null;
  if (expectedKind !== null && kind !== expectedKind) {
    errors.push("source.kind does not match accessKind");
  }
  if (kind === "static-url") {
    hasOnlyKeys(
      value,
      ["kind", "assetUrl"],
      "source",
      errors,
    );
    readHttpsUrl(value, "assetUrl", "source.assetUrl", errors);
    return;
  }
  if (kind === "json-api") {
    const adapter = readEnum(
      value.adapter,
      ["geojson-features", "paginated-rows"],
      "source.adapter",
      errors,
    );
    const validateFieldPaths = (): void => {
      if (value.fieldPaths === undefined) return;
      if (!Array.isArray(value.fieldPaths)) {
        errors.push("source.fieldPaths must be an array");
        return;
      }
      const schemaNames = new Set(
        schema.map((field) => field.name),
      );
      const seen = new Set<string>();
      value.fieldPaths.forEach((item, index) => {
        const label =
          "source.fieldPaths[" + String(index) + "]";
        if (!isRecord(item)) {
          errors.push(label + " must be an object");
          return;
        }
        hasOnlyKeys(item, ["field", "path"], label, errors);
        const field = readString(
          item,
          "field",
          label + ".field",
          errors,
        );
        const fieldPath = readString(
          item,
          "path",
          label + ".path",
          errors,
        );
        if (field !== null) {
          if (!schemaNames.has(field)) {
            errors.push(
              label +
                ".field is absent from schema: " +
                field,
            );
          }
          if (seen.has(field)) {
            errors.push(
              label + ".field is duplicated: " + field,
            );
          }
          seen.add(field);
        }
        if (
          fieldPath !== null &&
          !/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(
            fieldPath,
          )
        ) {
          errors.push(label + ".path must be a dot path");
        }
      });
    };
    if (adapter === "geojson-features") {
      hasOnlyKeys(
        value,
        [
          "kind",
          "adapter",
          "endpoint",
          "geometrySelection",
          "fieldPaths",
        ],
        "source",
        errors,
      );
      readHttpsUrl(value, "endpoint", "source.endpoint", errors);
      readEnum(
        value.geometrySelection,
        ["valid-points"],
        "source.geometrySelection",
        errors,
      );
      validateFieldPaths();
      return;
    }
    if (adapter === "paginated-rows") {
      hasOnlyKeys(
        value,
        [
          "kind",
          "adapter",
          "endpoint",
          "query",
          "resultsPath",
          "countPath",
          "pageSize",
          "limitParameter",
          "offsetParameter",
          "fieldPaths",
        ],
        "source",
        errors,
      );
      readHttpsUrl(value, "endpoint", "source.endpoint", errors);
      if (
        !Array.isArray(value.query) ||
        value.query.length === 0
      ) {
        errors.push(
          "source.query must be a non-empty array",
        );
      } else {
        value.query.forEach((item, index) => {
          const label =
            "source.query[" + String(index) + "]";
          if (!isRecord(item)) {
            errors.push(label + " must be an object");
            return;
          }
          hasOnlyKeys(
            item,
            ["name", "value"],
            label,
            errors,
          );
          const name = readString(
            item,
            "name",
            label + ".name",
            errors,
          );
          readString(item, "value", label + ".value", errors);
          if (
            name !== null &&
            !/^[A-Za-z][A-Za-z0-9_-]*$/.test(name)
          ) {
            errors.push(
              label + ".name must be a parameter name",
            );
          }
        });
      }
      for (const key of ["resultsPath", "countPath"]) {
        const dotPath = readString(
          value,
          key,
          "source." + key,
          errors,
        );
        if (
          dotPath !== null &&
          !/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(
            dotPath,
          )
        ) {
          errors.push("source." + key + " must be a dot path");
        }
      }
      const pageSize = readPositiveInteger(
        value.pageSize,
        "source.pageSize",
        errors,
      );
      if (pageSize !== null && pageSize > 1000) {
        errors.push("source.pageSize must not exceed 1000");
      }
      const limitParameter = readString(
        value,
        "limitParameter",
        "source.limitParameter",
        errors,
      );
      const offsetParameter = readString(
        value,
        "offsetParameter",
        "source.offsetParameter",
        errors,
      );
      for (const [label, parameter] of [
        ["limitParameter", limitParameter],
        ["offsetParameter", offsetParameter],
      ] as const) {
        if (
          parameter !== null &&
          !/^[A-Za-z][A-Za-z0-9_-]*$/.test(parameter)
        ) {
          errors.push(
            "source." + label + " must be a parameter name",
          );
        }
      }
      if (
        limitParameter !== null &&
        limitParameter === offsetParameter
      ) {
        errors.push(
          "source limit and offset parameters must differ",
        );
      }
      validateFieldPaths();
      return;
    }
    return;
  }
  if (kind === "stac") {
    hasOnlyKeys(
      value,
      [
        "kind",
        "catalogUrl",
        "collectionUrl",
        "assetKey",
        "maxDocuments",
        "maxDepth",
        "concurrency",
      ],
      "source",
      errors,
    );
    readHttpsUrl(
      value,
      "catalogUrl",
      "source.catalogUrl",
      errors,
    );
    readHttpsUrl(
      value,
      "collectionUrl",
      "source.collectionUrl",
      errors,
    );
    readString(value, "assetKey", "source.assetKey", errors);
    const maxDocuments = readPositiveInteger(
      value.maxDocuments,
      "source.maxDocuments",
      errors,
    );
    if (maxDocuments !== null && maxDocuments > 2000) {
      errors.push(
        "source.maxDocuments must not exceed 2000",
      );
    }
    const maxDepth = readPositiveInteger(
      value.maxDepth,
      "source.maxDepth",
      errors,
    );
    if (maxDepth !== null && maxDepth > 8) {
      errors.push("source.maxDepth must not exceed 8");
    }
    const concurrency = readPositiveInteger(
      value.concurrency,
      "source.concurrency",
      errors,
    );
    if (concurrency !== null && concurrency > 32) {
      errors.push("source.concurrency must not exceed 32");
    }
    return;
  }
  if (kind === "repository") {
    hasOnlyKeys(
      value,
      [
        "kind",
        "recordId",
        "versionDoi",
        "conceptDoi",
        "fileKey",
        "downloadUrl",
        "checksum",
      ],
      "source",
      errors,
    );
    readString(value, "recordId", "source.recordId", errors);
    readString(
      value,
      "versionDoi",
      "source.versionDoi",
      errors,
    );
    readString(
      value,
      "conceptDoi",
      "source.conceptDoi",
      errors,
    );
    readString(value, "fileKey", "source.fileKey", errors);
    readHttpsUrl(
      value,
      "downloadUrl",
      "source.downloadUrl",
      errors,
    );
    readString(value, "checksum", "source.checksum", errors);
    return;
  }
  hasOnlyKeys(
    value,
    ["kind", "endpoint", "metadataEndpoint", "queryTemplate"],
    "source",
    errors,
  );
  readHttpsUrl(value, "endpoint", "source.endpoint", errors);
  readHttpsUrl(
    value,
    "metadataEndpoint",
    "source.metadataEndpoint",
    errors,
  );
  const query = value.queryTemplate;
  if (!isRecord(query)) {
    errors.push("source.queryTemplate must be an object");
    return;
  }
  hasOnlyKeys(
    query,
    ["kind", "database", "table", "columns", "pageSize"],
    "source.queryTemplate",
    errors,
  );
  if (query.kind !== "datasette-table") {
    errors.push(
      "source.queryTemplate.kind must be datasette-table",
    );
  }
  for (const key of ["database", "table"]) {
    const slug = readString(
      query,
      key,
      "source.queryTemplate." + key,
      errors,
    );
    if (
      slug !== null &&
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {
      errors.push(
        "source.queryTemplate." + key + " must be a slug",
      );
    }
  }
  const pageSize = readPositiveInteger(
    query.pageSize,
    "source.queryTemplate.pageSize",
    errors,
  );
  if (pageSize !== null && pageSize > 1000) {
    errors.push(
      "source.queryTemplate.pageSize must not exceed 1000",
    );
  }
  if (!Array.isArray(query.columns)) {
    errors.push("source.queryTemplate.columns must be an array");
    return;
  }
  const columns = query.columns.filter(
    (column): column is string => typeof column === "string",
  );
  if (columns.length !== query.columns.length) {
    errors.push(
      "source.queryTemplate.columns must contain strings",
    );
  }
  const schemaNames = schema.map((field) => field.name);
  const columnSet = new Set(columns);
  if (
    columns.length !== schemaNames.length ||
    columnSet.size !== columns.length ||
    schemaNames.some((name) => !columnSet.has(name))
  ) {
    errors.push(
      "source.queryTemplate.columns must match schema fields",
    );
  }
}

function validateSnapshotPolicy(
  value: unknown,
  errors: string[],
): SnapshotPolicy | null {
  if (!isRecord(value)) {
    errors.push("snapshotPolicy must be an object");
    return null;
  }
  hasOnlyKeys(
    value,
    [
      "maxFetchedBytes",
      "maxRows",
      "previewRows",
      "previewSamplePoints",
    ],
    "snapshotPolicy",
    errors,
  );
  const maxFetchedBytes = readPositiveInteger(
    value.maxFetchedBytes,
    "snapshotPolicy.maxFetchedBytes",
    errors,
  );
  const maxRows = readPositiveInteger(
    value.maxRows,
    "snapshotPolicy.maxRows",
    errors,
  );
  const previewRows = readPositiveInteger(
    value.previewRows,
    "snapshotPolicy.previewRows",
    errors,
  );
  const previewSamplePoints = readPositiveInteger(
    value.previewSamplePoints,
    "snapshotPolicy.previewSamplePoints",
    errors,
  );
  if (
    maxFetchedBytes !== null &&
    maxFetchedBytes > alphaPinCaps.maxFetchedBytes
  ) {
    errors.push(
      "snapshotPolicy.maxFetchedBytes exceeds alpha cap",
    );
  }
  if (maxRows !== null && maxRows > alphaPinCaps.maxRows) {
    errors.push("snapshotPolicy.maxRows exceeds alpha cap");
  }
  if (
    previewRows !== null &&
    previewRows > alphaPinCaps.previewRows
  ) {
    errors.push("snapshotPolicy.previewRows exceeds alpha cap");
  }
  if (
    previewSamplePoints !== null &&
    previewSamplePoints > alphaPinCaps.previewSamplePoints
  ) {
    errors.push(
      "snapshotPolicy.previewSamplePoints exceeds alpha cap",
    );
  }
  if (
    maxFetchedBytes === null ||
    maxRows === null ||
    previewRows === null ||
    previewSamplePoints === null
  ) {
    return null;
  }
  return {
    maxFetchedBytes,
    maxRows,
    previewRows,
    previewSamplePoints,
  };
}

function validateDeclaredExtent(
  value: unknown,
  errors: string[],
): void {
  if (value === null) return;
  if (!isRecord(value)) {
    errors.push("declaredExtent must be an object or null");
    return;
  }
  hasOnlyKeys(
    value,
    [
      "minLongitude",
      "minLatitude",
      "maxLongitude",
      "maxLatitude",
    ],
    "declaredExtent",
    errors,
  );
  const readCoordinate = (
    key: string,
    min: number,
    max: number,
  ): number | null => {
    const coordinate = value[key];
    if (
      typeof coordinate !== "number" ||
      !Number.isFinite(coordinate) ||
      coordinate < min ||
      coordinate > max
    ) {
      errors.push(
        "declaredExtent." + key + " is out of range",
      );
      return null;
    }
    return coordinate;
  };
  const minLongitude = readCoordinate(
    "minLongitude",
    -180,
    180,
  );
  const maxLongitude = readCoordinate(
    "maxLongitude",
    -180,
    180,
  );
  const minLatitude = readCoordinate("minLatitude", -90, 90);
  const maxLatitude = readCoordinate("maxLatitude", -90, 90);
  if (
    minLongitude !== null &&
    maxLongitude !== null &&
    minLongitude > maxLongitude
  ) {
    errors.push("declaredExtent longitude range is inverted");
  }
  if (
    minLatitude !== null &&
    maxLatitude !== null &&
    minLatitude > maxLatitude
  ) {
    errors.push("declaredExtent latitude range is inverted");
  }
}

function validateSuggestedFacetFields(
  value: unknown,
  schema: readonly SchemaField[],
  errors: string[],
): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(
      "suggestedFacetFields must be a non-empty array",
    );
    return;
  }
  const seen = new Set<string>();
  value.forEach((item) => {
    if (typeof item !== "string" || item.trim() === "") {
      errors.push(
        "suggestedFacetFields must contain field names",
      );
      return;
    }
    if (seen.has(item)) {
      errors.push(
        "suggestedFacetFields has duplicate field " + item,
      );
      return;
    }
    seen.add(item);
    const field = schema.find(
      (candidate) => candidate.name === item,
    );
    if (field === undefined) {
      errors.push(
        "suggestedFacetFields field is absent from schema: " +
          item,
      );
    } else if (
      field.type !== "string" &&
      field.type !== "boolean" &&
      field.type !== "integer"
    ) {
      errors.push(
        "suggestedFacetFields field is not categorical: " +
          item,
      );
    }
  });
}

export function validateCatalogEntry(
  value: unknown,
): CatalogEntryValidation {
  if (!isRecord(value)) {
    return {
      ok: false,
      errors: ["Catalog Entry manifest must be an object"],
    };
  }
  const errors: string[] = [];
  hasOnlyKeys(
    value,
    [
      "schemaVersion",
      "manifestRevision",
      "catalogEntryId",
      "title",
      "category",
      "accessKind",
      "format",
      "geometryKind",
      "provider",
      "creators",
      "homepage",
      "license",
      "attribution",
      "termsUrl",
      "source",
      "schema",
      "geometryField",
      "timeField",
      "updateCadence",
      "snapshotPolicy",
      "declaredRowCount",
      "declaredExtent",
      "suggestedFacetFields",
    ],
    "Catalog Entry",
    errors,
  );
  if (value.schemaVersion !== catalogManifestSchemaVersion) {
    errors.push("schemaVersion must be 1");
  }
  readPositiveInteger(
    value.manifestRevision,
    "manifestRevision",
    errors,
  );
  const catalogEntryId = readString(
    value,
    "catalogEntryId",
    "catalogEntryId",
    errors,
  );
  if (
    catalogEntryId !== null &&
    !/^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(
      catalogEntryId,
    )
  ) {
    errors.push(
      "catalogEntryId must use provider/dataset slug form",
    );
  }
  readString(value, "title", "title", errors);
  readString(value, "provider", "provider", errors);
  readHttpsUrl(value, "homepage", "homepage", errors);
  readString(value, "attribution", "attribution", errors);
  readHttpsUrl(value, "termsUrl", "termsUrl", errors);
  if (
    !Array.isArray(value.creators) ||
    value.creators.length === 0 ||
    value.creators.some(
      (creator) =>
        typeof creator !== "string" || creator.trim() === "",
    )
  ) {
    errors.push("creators must be a non-empty string array");
  }
  readEnum(value.category, categories, "category", errors);
  const accessKind = readEnum(
    value.accessKind,
    accessKinds,
    "accessKind",
    errors,
  );
  const format = readEnum(
    value.format,
    formats,
    "format",
    errors,
  );
  const geometryKind = readEnum(
    value.geometryKind,
    geometryKinds,
    "geometryKind",
    errors,
  );
  if (geometryKind !== null && geometryKind !== "point") {
    errors.push("alpha Catalog Entry geometryKind must be point");
  }
  if (
    accessKind === "datasette-api" &&
    format !== null &&
    format !== "datasette-json-rows"
  ) {
    errors.push(
      "datasette-api format must be datasette-json-rows",
    );
  }
  if (
    accessKind !== null &&
    accessKind !== "datasette-api" &&
    format === "datasette-json-rows"
  ) {
    errors.push(
      "datasette-json-rows format requires datasette-api",
    );
  }
  if (
    accessKind === "static-url" &&
    format !== null &&
    format !== "csv" &&
    format !== "geojson"
  ) {
    errors.push("static-url format must be csv or geojson");
  }
  if (
    accessKind === "json-api" &&
    format !== null &&
    format !== "geojson" &&
    format !== "json"
  ) {
    errors.push("json-api format must be geojson or json");
  }
  if (
    accessKind === "stac-api" &&
    format !== null &&
    format !== "stac-json"
  ) {
    errors.push("stac-api format must be stac-json");
  }
  if (
    accessKind !== null &&
    accessKind !== "stac-api" &&
    format === "stac-json"
  ) {
    errors.push("stac-json format requires stac-api");
  }
  if (
    accessKind !== null &&
    accessKind !== "json-api" &&
    format === "json"
  ) {
    errors.push("json format requires json-api");
  }
  validateLicense(value.license, errors);
  const schema = validateSchema(value.schema, errors);
  validateGeometryField(
    value.geometryField,
    schema,
    format,
    errors,
  );
  if (value.timeField !== null) {
    if (typeof value.timeField !== "string") {
      errors.push("timeField must be a string or null");
    } else {
      const field = schema.find(
        (candidate) => candidate.name === value.timeField,
      );
      if (field === undefined) {
        errors.push(
          "timeField is absent from schema: " + value.timeField,
        );
      } else if (
        field.type !== "number" &&
        field.type !== "integer" &&
        field.type !== "date"
      ) {
        errors.push("timeField must be numeric or date");
      }
    }
  }
  validateSource(value.source, accessKind, schema, errors);
  readEnum(
    value.updateCadence,
    updateCadences,
    "updateCadence",
    errors,
  );
  const policy = validateSnapshotPolicy(
    value.snapshotPolicy,
    errors,
  );
  let declaredRowCount: number | null = null;
  if (value.declaredRowCount !== null) {
    declaredRowCount = readPositiveInteger(
      value.declaredRowCount,
      "declaredRowCount",
      errors,
    );
  }
  if (
    declaredRowCount !== null &&
    policy !== null &&
    declaredRowCount > policy.maxRows
  ) {
    errors.push("declaredRowCount exceeds snapshotPolicy.maxRows");
  }
  validateDeclaredExtent(value.declaredExtent, errors);
  validateSuggestedFacetFields(
    value.suggestedFacetFields,
    schema,
    errors,
  );

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: value as unknown as CatalogEntry,
  };
}

export const globalPowerPlantsCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "datasette/global-power-plants",
  title: "Global Power Plant Database",
  category: "industrial",
  accessKind: "datasette-api",
  format: "datasette-json-rows",
  geometryKind: "point",
  provider: "Datasette",
  creators: ["World Resources Institute"],
  homepage: "https://datasette.io/global-power-plants",
  license: {
    family: "CC-BY",
    spdxId: "CC-BY-4.0",
    name: "Creative Commons Attribution 4.0 International",
    url: "https://creativecommons.org/licenses/by/4.0/",
    shareAlike: false,
  },
  attribution:
    "Global Power Plant Database by World Resources Institute. Creative Commons Attribution 4.0 International. https://datasette.io/global-power-plants",
  termsUrl: "https://creativecommons.org/licenses/by/4.0/",
  source: {
    kind: "datasette",
    endpoint:
      "https://datasette.io/global-power-plants/global-power-plants.json",
    metadataEndpoint:
      "https://datasette.io/global-power-plants.json",
    queryTemplate: {
      kind: "datasette-table",
      database: "global-power-plants",
      table: "global-power-plants",
      columns: [
        "gppd_idnr",
        "name",
        "country",
        "country_long",
        "capacity_mw",
        "latitude",
        "longitude",
        "primary_fuel",
        "commissioning_year",
        "owner",
        "source",
        "url",
        "year_of_capacity_data",
        "estimated_generation_gwh",
      ],
      pageSize: 1000,
    },
  },
  schema: [
    {
      name: "gppd_idnr",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "name",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "country",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "country_long",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "capacity_mw",
      type: "number",
      nullable: false,
      unit: "MW",
    },
    {
      name: "latitude",
      type: "number",
      nullable: false,
      unit: "deg",
    },
    {
      name: "longitude",
      type: "number",
      nullable: false,
      unit: "deg",
    },
    {
      name: "primary_fuel",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "commissioning_year",
      type: "number",
      nullable: true,
      unit: null,
    },
    {
      name: "owner",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "source",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "url",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "year_of_capacity_data",
      type: "integer",
      nullable: true,
      unit: null,
    },
    {
      name: "estimated_generation_gwh",
      type: "number",
      nullable: true,
      unit: "GW.h",
    },
  ],
  geometryField: {
    kind: "latitude-longitude",
    latitudeField: "latitude",
    longitudeField: "longitude",
  },
  timeField: "commissioning_year",
  updateCadence: "manual",
  snapshotPolicy: {
    maxFetchedBytes: alphaPinCaps.maxFetchedBytes,
    maxRows: alphaPinCaps.maxRows,
    previewRows: alphaPinCaps.previewRows,
    previewSamplePoints: alphaPinCaps.previewSamplePoints,
  },
  declaredRowCount: 33643,
  declaredExtent: {
    minLongitude: -179.9777,
    minLatitude: -77.847,
    maxLongitude: 179.3887,
    maxLatitude: 71.292,
  },
  suggestedFacetFields: [
    "country",
    "country_long",
    "primary_fuel",
    "owner",
    "source",
  ],
};

export const ourAirportsCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "ourairports/airports",
  title: "OurAirports Airports",
  category: "industrial",
  accessKind: "static-url",
  format: "csv",
  geometryKind: "point",
  provider: "OurAirports",
  creators: ["David Megginson", "OurAirports contributors"],
  homepage: "https://ourairports.com/data/",
  license: {
    family: "public-domain",
    spdxId: null,
    name: "Public Domain",
    url: "https://ourairports.com/data/",
    shareAlike: false,
    explicitStatement:
      "OurAirports states that its data is released " +
      "into the public domain.",
  },
  attribution:
    "OurAirports airports by David Megginson and " +
    "OurAirports contributors. Public domain. " +
    "https://ourairports.com/data/",
  termsUrl: "https://ourairports.com/data/",
  source: {
    kind: "static-url",
    assetUrl:
      "https://davidmegginson.github.io/" +
      "ourairports-data/airports.csv",
  },
  schema: [
    {
      name: "id",
      type: "integer",
      nullable: false,
      unit: null,
    },
    {
      name: "ident",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "type",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "name",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "latitude_deg",
      type: "number",
      nullable: false,
      unit: "deg",
    },
    {
      name: "longitude_deg",
      type: "number",
      nullable: false,
      unit: "deg",
    },
    {
      name: "elevation_ft",
      type: "integer",
      nullable: true,
      unit: "ft",
    },
    {
      name: "continent",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "iso_country",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "iso_region",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "municipality",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "scheduled_service",
      type: "string",
      nullable: false,
      unit: null,
    },
    {
      name: "icao_code",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "iata_code",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "gps_code",
      type: "string",
      nullable: true,
      unit: null,
    },
    {
      name: "local_code",
      type: "string",
      nullable: true,
      unit: null,
    },
  ],
  geometryField: {
    kind: "latitude-longitude",
    latitudeField: "latitude_deg",
    longitudeField: "longitude_deg",
  },
  timeField: null,
  updateCadence: "daily",
  snapshotPolicy: {
    maxFetchedBytes: alphaPinCaps.maxFetchedBytes,
    maxRows: alphaPinCaps.maxRows,
    previewRows: alphaPinCaps.previewRows,
    previewSamplePoints: alphaPinCaps.previewSamplePoints,
  },
  declaredRowCount: 86623,
  declaredExtent: {
    minLongitude: -179.876999,
    minLatitude: -90,
    maxLongitude: 179.9757,
    maxLatitude: 90,
  },
  suggestedFacetFields: [
    "type",
    "continent",
    "iso_country",
    "scheduled_service",
  ],
};

export const naturalEarthPopulatedPlacesCatalogEntry: CatalogEntry =
  {
    schemaVersion: 1,
    manifestRevision: 1,
    catalogEntryId: "natural-earth/populated-places",
    title: "Natural Earth Populated Places",
    category: "other",
    accessKind: "static-url",
    format: "geojson",
    geometryKind: "point",
    provider: "Natural Earth",
    creators: ["Natural Earth"],
    homepage:
      "https://www.naturalearthdata.com/downloads/" +
      "10m-cultural-vectors/10m-populated-places/",
    license: {
      family: "public-domain",
      spdxId: null,
      name: "Public Domain",
      url: "https://www.naturalearthdata.com/about/terms-of-use/",
      shareAlike: false,
      explicitStatement:
        "Natural Earth states that all versions of its " +
        "raster and vector map data are in the public domain.",
    },
    attribution:
      "Natural Earth populated places by Natural Earth. " +
      "Public domain. " +
      "https://www.naturalearthdata.com/about/terms-of-use/",
    termsUrl:
      "https://www.naturalearthdata.com/about/terms-of-use/",
    source: {
      kind: "static-url",
      assetUrl:
        "https://raw.githubusercontent.com/nvkelso/" +
        "natural-earth-vector/master/geojson/" +
        "ne_10m_populated_places_simple.geojson",
    },
    schema: [
      {
        name: "ne_id",
        type: "integer",
        nullable: false,
        unit: null,
      },
      {
        name: "name",
        type: "string",
        nullable: false,
        unit: null,
      },
      {
        name: "nameascii",
        type: "string",
        nullable: false,
        unit: null,
      },
      {
        name: "adm0name",
        type: "string",
        nullable: false,
        unit: null,
      },
      {
        name: "adm0_a3",
        type: "string",
        nullable: false,
        unit: null,
      },
      {
        name: "adm1name",
        type: "string",
        nullable: true,
        unit: null,
      },
      {
        name: "iso_a2",
        type: "string",
        nullable: false,
        unit: null,
      },
      {
        name: "featurecla",
        type: "string",
        nullable: false,
        unit: null,
      },
      {
        name: "scalerank",
        type: "integer",
        nullable: false,
        unit: null,
      },
      {
        name: "labelrank",
        type: "integer",
        nullable: true,
        unit: null,
      },
      {
        name: "pop_max",
        type: "integer",
        nullable: false,
        unit: null,
      },
      {
        name: "megacity",
        type: "integer",
        nullable: false,
        unit: null,
      },
      {
        name: "worldcity",
        type: "integer",
        nullable: false,
        unit: null,
      },
      {
        name: "adm0cap",
        type: "integer",
        nullable: false,
        unit: null,
      },
      {
        name: "geometry",
        type: "geometry",
        nullable: false,
        unit: null,
      },
    ],
    geometryField: {
      kind: "geojson-geometry",
      field: "geometry",
    },
    timeField: null,
    updateCadence: "manual",
    snapshotPolicy: {
      maxFetchedBytes: alphaPinCaps.maxFetchedBytes,
      maxRows: alphaPinCaps.maxRows,
      previewRows: alphaPinCaps.previewRows,
      previewSamplePoints: alphaPinCaps.previewSamplePoints,
    },
    declaredRowCount: 7342,
    declaredExtent: {
      minLongitude: -179.589979,
      minLatitude: -90,
      maxLongitude: 179.383304,
      maxLatitude: 82.483323,
    },
    suggestedFacetFields: [
      "adm0name",
      "adm0_a3",
      "featurecla",
      "scalerank",
    ],
  };


const alphaSnapshotPolicy: SnapshotPolicy = {
  maxFetchedBytes: alphaPinCaps.maxFetchedBytes,
  maxRows: alphaPinCaps.maxRows,
  previewRows: alphaPinCaps.previewRows,
  previewSamplePoints: alphaPinCaps.previewSamplePoints,
};

function catalogField(
  name: string,
  type: SchemaFieldType,
  nullable = false,
  unit: string | null = null,
): SchemaField {
  return { name, type, nullable, unit };
}

function publicDomainLicense(
  url: string,
  explicitStatement: string,
): CatalogLicense {
  return {
    family: "public-domain",
    spdxId: null,
    name: "Public Domain",
    url,
    shareAlike: false,
    explicitStatement,
  };
}

const ourAirportsLicense = publicDomainLicense(
  "https://ourairports.com/data/",
  "OurAirports states that its data is released " +
    "into the public domain.",
);

const naturalEarthLicense = publicDomainLicense(
  "https://www.naturalearthdata.com/about/terms-of-use/",
  "Natural Earth states that all versions of its " +
    "raster and vector map data are in the public domain.",
);

export const ourAirportsNavaidsCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "ourairports/navaids",
  title: "OurAirports Navaids",
  category: "industrial",
  accessKind: "static-url",
  format: "csv",
  geometryKind: "point",
  provider: "OurAirports",
  creators: ["David Megginson", "OurAirports contributors"],
  homepage: "https://ourairports.com/data/",
  license: ourAirportsLicense,
  attribution:
    "OurAirports navaids by David Megginson and " +
    "OurAirports contributors. Public domain. " +
    "https://ourairports.com/data/",
  termsUrl: "https://ourairports.com/data/",
  source: {
    kind: "static-url",
    assetUrl:
      "https://davidmegginson.github.io/" +
      "ourairports-data/navaids.csv",
  },
  schema: [
    catalogField("id", "integer"),
    catalogField("filename", "string"),
    catalogField("ident", "string"),
    catalogField("name", "string"),
    catalogField("type", "string"),
    catalogField("frequency_khz", "integer", false, "kHz"),
    catalogField("latitude_deg", "number", false, "deg"),
    catalogField("longitude_deg", "number", false, "deg"),
    catalogField("elevation_ft", "integer", true, "ft"),
    catalogField("iso_country", "string"),
    catalogField("dme_frequency_khz", "integer", true, "kHz"),
    catalogField("dme_channel", "string", true),
    catalogField("dme_latitude_deg", "number", true, "deg"),
    catalogField("dme_longitude_deg", "number", true, "deg"),
    catalogField("dme_elevation_ft", "integer", true, "ft"),
    catalogField("slaved_variation_deg", "number", true, "deg"),
    catalogField("magnetic_variation_deg", "number", true, "deg"),
    catalogField("usageType", "string", true),
    catalogField("power", "string", true),
    catalogField("associated_airport", "string", true),
  ],
  geometryField: {
    kind: "latitude-longitude",
    latitudeField: "latitude_deg",
    longitudeField: "longitude_deg",
  },
  timeField: null,
  updateCadence: "daily",
  snapshotPolicy: alphaSnapshotPolicy,
  declaredRowCount: 11008,
  declaredExtent: {
    minLongitude: -179.88099670410156,
    minLatitude: -89.99520111083984,
    maxLongitude: 179.31500244140625,
    maxLatitude: 82.52580261230469,
  },
  suggestedFacetFields: [
    "type",
    "iso_country",
    "usageType",
    "power",
  ],
};

export const naturalEarthPortsCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "natural-earth/ports",
  title: "Natural Earth Ports",
  category: "industrial",
  accessKind: "static-url",
  format: "geojson",
  geometryKind: "point",
  provider: "Natural Earth",
  creators: ["Natural Earth"],
  homepage:
    "https://www.naturalearthdata.com/downloads/" +
    "10m-cultural-vectors/ports/",
  license: naturalEarthLicense,
  attribution:
    "Natural Earth ports by Natural Earth. Public domain. " +
    "https://www.naturalearthdata.com/about/terms-of-use/",
  termsUrl:
    "https://www.naturalearthdata.com/about/terms-of-use/",
  source: {
    kind: "static-url",
    assetUrl:
      "https://raw.githubusercontent.com/nvkelso/" +
      "natural-earth-vector/master/geojson/" +
      "ne_10m_ports.geojson",
  },
  schema: [
    catalogField("scalerank", "integer"),
    catalogField("featurecla", "string"),
    catalogField("name", "string"),
    catalogField("website", "string", true),
    catalogField("natlscale", "integer"),
    catalogField("ne_id", "integer"),
    catalogField("geometry", "geometry"),
  ],
  geometryField: {
    kind: "geojson-geometry",
    field: "geometry",
  },
  timeField: null,
  updateCadence: "manual",
  snapshotPolicy: alphaSnapshotPolicy,
  declaredRowCount: 1081,
  declaredExtent: {
    minLongitude: -171.75795,
    minLatitude: -54.809444,
    maxLongitude: 179.309364,
    maxLatitude: 78.226111,
  },
  suggestedFacetFields: [
    "featurecla",
    "scalerank",
    "natlscale",
  ],
};

export const naturalEarthElevationPointsCatalogEntry: CatalogEntry =
  {
    schemaVersion: 1,
    manifestRevision: 1,
    catalogEntryId: "natural-earth/elevation-points",
    title: "Natural Earth Elevation Points",
    category: "other",
    accessKind: "static-url",
    format: "geojson",
    geometryKind: "point",
    provider: "Natural Earth",
    creators: ["Natural Earth"],
    homepage:
      "https://www.naturalearthdata.com/downloads/" +
      "10m-physical-vectors/",
    license: naturalEarthLicense,
    attribution:
      "Natural Earth elevation points by Natural Earth. " +
      "Public domain. " +
      "https://www.naturalearthdata.com/about/terms-of-use/",
    termsUrl:
      "https://www.naturalearthdata.com/about/terms-of-use/",
    source: {
      kind: "static-url",
      assetUrl:
        "https://raw.githubusercontent.com/nvkelso/" +
        "natural-earth-vector/master/geojson/" +
        "ne_10m_geography_regions_elevation_points.geojson",
    },
    schema: [
      catalogField("scalerank", "integer"),
      catalogField("featurecla", "string"),
      catalogField("name", "string", true),
      catalogField("elevation", "integer", false, "m"),
      catalogField("comment", "string", true),
      catalogField("name_alt", "string", true),
      catalogField("lat_y", "number", false, "deg"),
      catalogField("long_x", "number", false, "deg"),
      catalogField("nation1", "string", true),
      catalogField("nation2", "string", true),
      catalogField("region", "string"),
      catalogField("subregion", "string", true),
      catalogField("min_zoom", "number"),
      catalogField("wikidataid", "string", true),
      catalogField("ne_id", "integer"),
      catalogField("geometry", "geometry"),
    ],
    geometryField: {
      kind: "geojson-geometry",
      field: "geometry",
    },
    timeField: null,
    updateCadence: "manual",
    snapshotPolicy: alphaSnapshotPolicy,
    declaredRowCount: 711,
    declaredExtent: {
      minLongitude: -178.155202,
      minLatitude: -85.710016,
      maxLongitude: 179.203625,
      maxLatitude: 83.327403,
    },
    suggestedFacetFields: [
      "featurecla",
      "region",
      "nation1",
      "scalerank",
    ],
  };

export const usgsEarthquakesCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "usgs/earthquakes-past-month",
  title: "USGS Earthquakes Past Month",
  category: "other",
  accessKind: "static-url",
  format: "csv",
  geometryKind: "point",
  provider: "USGS",
  creators: ["U.S. Geological Survey"],
  homepage:
    "https://earthquake.usgs.gov/earthquakes/feed/" +
    "v1.0/csv.php",
  license: publicDomainLicense(
    "https://www.usgs.gov/information-policies-and-" +
      "instructions/copyrights-and-credits",
    "USGS states that its information products are in " +
      "the public domain unless otherwise noted; network " +
      "and source fields are retained in each row.",
  ),
  attribution:
    "USGS Earthquake Hazards Program earthquake feed, " +
    "past month. Public domain. " +
    "https://earthquake.usgs.gov/earthquakes/feed/v1.0/csv.php",
  termsUrl:
    "https://www.usgs.gov/information-policies-and-" +
    "instructions/copyrights-and-credits",
  source: {
    kind: "static-url",
    assetUrl:
      "https://earthquake.usgs.gov/earthquakes/feed/" +
      "v1.0/summary/all_month.csv",
  },
  schema: [
    catalogField("time", "date"),
    catalogField("latitude", "number", false, "deg"),
    catalogField("longitude", "number", false, "deg"),
    catalogField("depth", "number", true, "km"),
    catalogField("mag", "number", true),
    catalogField("magType", "string", true),
    catalogField("nst", "integer", true),
    catalogField("gap", "number", true, "deg"),
    catalogField("dmin", "number", true, "deg"),
    catalogField("rms", "number", true, "s"),
    catalogField("net", "string"),
    catalogField("id", "string"),
    catalogField("updated", "date"),
    catalogField("place", "string", true),
    catalogField("type", "string"),
    catalogField("horizontalError", "number", true, "km"),
    catalogField("depthError", "number", true, "km"),
    catalogField("magError", "number", true),
    catalogField("magNst", "integer", true),
    catalogField("status", "string"),
    catalogField("locationSource", "string"),
    catalogField("magSource", "string"),
  ],
  geometryField: {
    kind: "latitude-longitude",
    latitudeField: "latitude",
    longitudeField: "longitude",
  },
  timeField: "time",
  updateCadence: "daily",
  snapshotPolicy: alphaSnapshotPolicy,
  declaredRowCount: null,
  declaredExtent: null,
  suggestedFacetFields: ["type", "magType", "net", "status"],
};

export const nasaEonetCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "nasa-eonet/open-point-events",
  title: "NASA EONET Open Point Events",
  category: "other",
  accessKind: "json-api",
  format: "geojson",
  geometryKind: "point",
  provider: "NASA Earth Observatory",
  creators: ["NASA Earth Observatory Natural Event Tracker"],
  homepage: "https://eonet.gsfc.nasa.gov/",
  license: {
    family: "custom",
    spdxId: null,
    name: "NASA EONET Terms",
    url: "https://eonet.gsfc.nasa.gov/what-is-eonet",
    shareAlike: false,
    explicitStatement:
      "EONET metadata is provided for visualization and " +
      "general information. Spatial and temporal extents " +
      "may be approximations, and source identifiers are " +
      "retained in each row.",
  },
  attribution:
    "NASA Earth Observatory Natural Event Tracker open " +
    "point events. Metadata may approximate spatial and " +
    "temporal extent. https://eonet.gsfc.nasa.gov/what-is-eonet",
  termsUrl: "https://eonet.gsfc.nasa.gov/what-is-eonet",
  source: {
    kind: "json-api",
    adapter: "geojson-features",
    endpoint:
      "https://eonet.gsfc.nasa.gov/api/v3/events/geojson" +
      "?status=open",
    geometrySelection: "valid-points",
    fieldPaths: [
      {
        field: "categoryId",
        path: "properties.categories.0.id",
      },
      {
        field: "categoryTitle",
        path: "properties.categories.0.title",
      },
      {
        field: "sourceId",
        path: "properties.sources.0.id",
      },
    ],
  },
  schema: [
    catalogField("id", "string"),
    catalogField("title", "string"),
    catalogField("description", "string", true),
    catalogField("link", "string"),
    catalogField("closed", "date", true),
    catalogField("date", "date", true),
    catalogField("magnitudeValue", "number", true),
    catalogField("magnitudeUnit", "string", true),
    catalogField("categoryId", "string", true),
    catalogField("categoryTitle", "string", true),
    catalogField("sourceId", "string", true),
    catalogField("geometry", "geometry"),
  ],
  geometryField: {
    kind: "geojson-geometry",
    field: "geometry",
  },
  timeField: "date",
  updateCadence: "daily",
  snapshotPolicy: alphaSnapshotPolicy,
  declaredRowCount: null,
  declaredExtent: null,
  suggestedFacetFields: [
    "categoryId",
    "categoryTitle",
    "magnitudeUnit",
    "sourceId",
  ],
};

export const jaxaAw3d30CatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "jaxa-aw3d30/level-2-cog-tiles",
  title: "JAXA AW3D30 Level-2 COG Tiles",
  category: "natural-resource",
  accessKind: "stac-api",
  format: "stac-json",
  geometryKind: "point",
  provider: "JAXA EORC",
  creators: ["JAXA", "JAXA EORC", "JAXA EORC ALOS Group"],
  homepage:
    "https://www.eorc.jaxa.jp/ALOS/en/dataset/" +
    "aw3d30/aw3d30_e.htm",
  license: {
    family: "custom",
    spdxId: null,
    name: "JAXA Earth Observation Data Policy",
    url: "https://earth.jaxa.jp/policy/",
    shareAlike: false,
    explicitStatement:
      "The STAC Collection declares a proprietary license " +
      "and links to the JAXA Earth Observation Data Policy; " +
      "use is subject to that policy.",
  },
  attribution:
    "JAXA ALOS World 3D-30m (AW3D30) Digital Surface " +
    "Model Level-2 COG tiles. Use subject to the JAXA " +
    "Earth Observation Data Policy. " +
    "https://earth.jaxa.jp/policy/",
  termsUrl: "https://earth.jaxa.jp/policy/",
  source: {
    kind: "stac",
    catalogUrl:
      "https://s3.ap-northeast-1.wasabisys.com/je-pds/" +
      "cog/v1/JAXA.EORC_ALOS.PRISM_AW3D30.v3.2_global/" +
      "2021-02/2/catalog.json",
    collectionUrl:
      "https://s3.ap-northeast-1.wasabisys.com/je-pds/" +
      "cog/v1/JAXA.EORC_ALOS.PRISM_AW3D30.v3.2_global/" +
      "collection.json",
    assetKey: "DSM",
    maxDocuments: 600,
    maxDepth: 3,
    concurrency: 12,
  },
  schema: [
    catalogField("id", "string"),
    catalogField("title", "string"),
    catalogField("collection", "string"),
    catalogField("startDatetime", "date"),
    catalogField("endDatetime", "date"),
    catalogField("cogLevel", "integer"),
    catalogField("west", "number", false, "deg"),
    catalogField("south", "number", false, "deg"),
    catalogField("east", "number", false, "deg"),
    catalogField("north", "number", false, "deg"),
    catalogField("centerLongitude", "number", false, "deg"),
    catalogField("centerLatitude", "number", false, "deg"),
    catalogField("assetKey", "string"),
    catalogField("assetTitle", "string", true),
    catalogField("assetType", "string", true),
    catalogField("assetRoles", "string", true),
    catalogField("assetHref", "string"),
    catalogField("itemUrl", "string"),
  ],
  geometryField: {
    kind: "latitude-longitude",
    latitudeField: "centerLatitude",
    longitudeField: "centerLongitude",
  },
  timeField: "startDatetime",
  updateCadence: "manual",
  snapshotPolicy: alphaSnapshotPolicy,
  declaredRowCount: 472,
  declaredExtent: {
    minLongitude: -180,
    minLatitude: -90,
    maxLongitude: 180,
    maxLatitude: 90,
  },
  suggestedFacetFields: [
    "cogLevel",
    "collection",
    "assetKey",
  ],
};

export const gbifBlueWhaleCatalogEntry: CatalogEntry = {
  schemaVersion: 1,
  manifestRevision: 1,
  catalogEntryId: "gbif/blue-whale-occurrences-2024-2026",
  title: "GBIF Blue Whale Occurrences 2024-2026",
  category: "natural-resource",
  accessKind: "json-api",
  format: "json",
  geometryKind: "point",
  provider: "GBIF",
  creators: ["GBIF dataset publishers"],
  homepage:
    "https://www.gbif.org/occurrence/search" +
    "?scientificName=Balaenoptera+musculus" +
    "&hasCoordinate=true",
  license: {
    family: "mixed",
    spdxId: null,
    name: "CC0 1.0 and CC BY 4.0 by record",
    url: "https://www.gbif.org/terms/data-user",
    shareAlike: false,
    explicitStatement:
      "The query is filtered to CC0 and CC BY records. " +
      "Each row retains its license, rights holder, and " +
      "dataset name, and GBIF citation guidelines apply.",
  },
  attribution:
    "GBIF occurrence data for Balaenoptera musculus, " +
    "2024-2026, filtered to CC0 and CC BY records. " +
    "Cite dataset publishers and GBIF per " +
    "https://www.gbif.org/citation-guidelines",
  termsUrl: "https://www.gbif.org/terms/data-user",
  source: {
    kind: "json-api",
    adapter: "paginated-rows",
    endpoint: "https://api.gbif.org/v1/occurrence/search",
    query: [
      {
        name: "scientificName",
        value: "Balaenoptera musculus",
      },
      { name: "hasCoordinate", value: "true" },
      { name: "occurrenceStatus", value: "PRESENT" },
      { name: "license", value: "CC0_1_0" },
      { name: "license", value: "CC_BY_4_0" },
      { name: "year", value: "2024,2026" },
    ],
    resultsPath: "results",
    countPath: "count",
    pageSize: 300,
    limitParameter: "limit",
    offsetParameter: "offset",
  },
  schema: [
    catalogField("key", "integer"),
    catalogField("gbifID", "string"),
    catalogField("occurrenceID", "string", true),
    catalogField("scientificName", "string"),
    catalogField("species", "string"),
    catalogField("vernacularName", "string", true),
    catalogField("decimalLatitude", "number", false, "deg"),
    catalogField("decimalLongitude", "number", false, "deg"),
    catalogField(
      "coordinateUncertaintyInMeters",
      "number",
      true,
      "m",
    ),
    catalogField("eventDate", "string", true),
    catalogField("year", "integer"),
    catalogField("month", "integer", true),
    catalogField("day", "integer", true),
    catalogField("country", "string", true),
    catalogField("countryCode", "string", true),
    catalogField("stateProvince", "string", true),
    catalogField("locality", "string", true),
    catalogField("basisOfRecord", "string"),
    catalogField("occurrenceStatus", "string"),
    catalogField("datasetName", "string", true),
    catalogField("datasetKey", "string"),
    catalogField("institutionCode", "string", true),
    catalogField("collectionCode", "string", true),
    catalogField("catalogNumber", "string", true),
    catalogField("recordedBy", "string", true),
    catalogField("rightsHolder", "string", true),
    catalogField("license", "string"),
    catalogField("references", "string", true),
    catalogField("iucnRedListCategory", "string", true),
  ],
  geometryField: {
    kind: "latitude-longitude",
    latitudeField: "decimalLatitude",
    longitudeField: "decimalLongitude",
  },
  timeField: "year",
  updateCadence: "daily",
  snapshotPolicy: alphaSnapshotPolicy,
  declaredRowCount: null,
  declaredExtent: null,
  suggestedFacetFields: [
    "country",
    "datasetName",
    "license",
    "year",
  ],
};

export const curatedCatalogEntries: readonly CatalogEntry[] = [
  globalPowerPlantsCatalogEntry,
  ourAirportsCatalogEntry,
  naturalEarthPopulatedPlacesCatalogEntry,
  ourAirportsNavaidsCatalogEntry,
  naturalEarthPortsCatalogEntry,
  naturalEarthElevationPointsCatalogEntry,
  usgsEarthquakesCatalogEntry,
  nasaEonetCatalogEntry,
  jaxaAw3d30CatalogEntry,
  gbifBlueWhaleCatalogEntry,
];
