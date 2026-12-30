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
  | "repository-api";

export type CatalogFormat =
  | "datasette-json-rows"
  | "geojson"
  | "csv";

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
  | "Apache-2.0";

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
  "repository-api",
];

const formats: readonly CatalogFormat[] = [
  "datasette-json-rows",
  "geojson",
  "csv",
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
  if (family === "public-domain") {
    if (spdxId !== null) {
      errors.push(
        "public-domain license.spdxId must be null",
      );
    }
    if (typeof explicitStatement !== "string") {
      errors.push(
        "public-domain license requires explicitStatement",
      );
    }
    return;
  }
  if (explicitStatement !== undefined) {
    errors.push(
      "license.explicitStatement is public-domain only",
    );
  }
  if (typeof spdxId !== "string") {
    errors.push("license.spdxId is required");
    return;
  }
  const spdxPatterns: Record<
    Exclude<LicenseFamily, "public-domain">,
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
    ["datasette", "static-url", "repository"],
    "source.kind",
    errors,
  );
  if (kind === null) return;
  const expectedKind =
    accessKind === "datasette-api"
      ? "datasette"
      : accessKind === "static-url"
        ? "static-url"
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
};

export const curatedCatalogEntries: readonly CatalogEntry[] = [
  globalPowerPlantsCatalogEntry,
];
