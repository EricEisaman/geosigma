import type { DatasetRow, DatasetValue } from "./dataset";
import type { DatasetExploration } from "./dataset-exploration";

export const layerProjectSchemaVersion = 2;
export const projectExportFormat =
  "geosigma-project-metadata";
export const projectExportVersion = 1;

export type BaseMap = {
  readonly kind: "osm" | "natural-earth";
  readonly style?: string;
};

export type ClusterMethod = "elbow" | "silhouette";

export type DatasetLayerPresentation = {
  readonly color: string;
  readonly tooltipsEnabled: boolean;
  readonly tooltipFields: readonly string[];
  readonly clusteringEnabled: boolean;
  readonly clusterMethod: ClusterMethod;
  readonly automaticClusterCount: number | null;
  readonly clusterCountOverride: number | null;
  readonly clusterVisualScale: number;
};

export type DatasetLayerSource = {
  readonly catalogEntryId: string;
  readonly title: string;
  readonly provider: string;
  readonly exploration: DatasetExploration;
  readonly representedRowCount: number;
  readonly totalRowCount: number;
  readonly fetchedAt: string;
};

export type DatasetLayerPoint = {
  readonly longitude: number;
  readonly latitude: number;
  readonly row: DatasetRow;
};

export type DatasetLayerPayload = {
  readonly source: DatasetLayerSource;
  readonly fields: readonly string[];
  readonly points: readonly DatasetLayerPoint[];
  readonly presentation: DatasetLayerPresentation;
};

export type DesignLayer = {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly visible: boolean;
  readonly opacity: number;
  readonly payload: unknown;
};

export type DatasetDesignLayer = DesignLayer & {
  readonly kind: "dataset-catalog";
  readonly payload: DatasetLayerPayload;
};

export type LayerProject = {
  readonly schemaVersion: typeof layerProjectSchemaVersion;
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly baseMap: BaseMap;
  readonly layers: readonly DesignLayer[];
  readonly syncByCatalogEntryId?: Readonly<
    Record<string, boolean>
  >;
};

export function datasetSourceSyncEnabled(
  project: LayerProject,
  catalogEntryId: string,
): boolean {
  return project.syncByCatalogEntryId?.[catalogEntryId] ?? true;
}

export type CatalogueMetadata = {
  readonly id: string;
  readonly name: string;
  readonly updatedAt: string;
  readonly schemaVersion: number;
  readonly sourceProjectId?: string;
};

export type DesignerModel = {
  readonly catalogue: readonly CatalogueMetadata[];
  readonly activeProject: LayerProject | null;
  readonly draftProject: LayerProject | null;
  readonly pendingSaveProject: LayerProject | null;
  readonly selectedLayerId: string | null;
  readonly previewMode: boolean;
  readonly historyPast: readonly LayerProject[];
  readonly historyFuture: readonly LayerProject[];
  readonly coalesceKey: string | null;
  readonly storageStatus: "unknown" | "ready" | "saving" | "error";
  readonly storagePersisted: boolean | null;
  readonly storageUsage: number | null;
  readonly storageQuota: number | null;
  readonly runtimeBaseMapStatus: string | null;
  readonly warnings: readonly string[];
  readonly error: string | null;
  readonly prompt: "save-or-discard" | null;
};

export type LayerProjectValidation =
  | {
      readonly ok: true;
      readonly project: LayerProject;
      readonly warnings: readonly string[];
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

const knownOsmStyles = new Set([
  "voyager",
  "positron",
  "dark-matter",
]);

const filterOperators = new Set([
  "exact",
  "contains",
  "gt",
  "gte",
  "lt",
  "lte",
  "is-null",
  "is-not-null",
]);

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
  );
}

export function defaultDatasetLayerPresentation(
  fields: readonly string[],
): DatasetLayerPresentation {
  return {
    color: "#ff2e8c",
    tooltipsEnabled: false,
    tooltipFields: fields.slice(0, 5),
    clusteringEnabled: false,
    clusterMethod: "silhouette",
    automaticClusterCount: null,
    clusterCountOverride: null,
    clusterVisualScale: 1,
  };
}

export function effectiveClusterCount(
  presentation: DatasetLayerPresentation,
): number | null {
  return (
    presentation.clusterCountOverride ??
    presentation.automaticClusterCount
  );
}

export function presentationForRestoredDatasetLayer(
  presentation: DatasetLayerPresentation,
  _fields: readonly string[],
  pointCount: number,
): DatasetLayerPresentation {
  const tooltipFields = [
    ...new Set(presentation.tooltipFields),
  ];
  const maxClusterCount = Math.max(1, pointCount);
  const clampClusterCount = (
    value: number | null,
  ): number | null =>
    value === null
      ? null
      : Math.min(value, maxClusterCount);
  const automaticClusterCount = clampClusterCount(
    presentation.automaticClusterCount,
  );
  const clusterCountOverride = clampClusterCount(
    presentation.clusterCountOverride,
  );
  const clusteringEnabled =
    presentation.clusteringEnabled &&
    pointCount > 0 &&
    (clusterCountOverride ?? automaticClusterCount) !== null;
  return {
    ...presentation,
    tooltipFields,
    clusteringEnabled,
    automaticClusterCount,
    clusterCountOverride,
  };
}

export function isDatasetLayer(
  layer: DesignLayer,
): layer is DatasetDesignLayer {
  return layer.kind === "dataset-catalog";
}

function validExploration(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.filters)) return false;
  const filtersValid = value.filters.every((filter) => {
    if (!isRecord(filter)) return false;
    return (
      isNonEmptyString(filter.field) &&
      typeof filter.operator === "string" &&
      filterOperators.has(filter.operator) &&
      (filter.value === null ||
        typeof filter.value === "string" ||
        typeof filter.value === "boolean" ||
        isFiniteNumber(filter.value))
    );
  });
  if (!filtersValid) return false;
  if (!Array.isArray(value.facetFields)) return false;
  if (
    !value.facetFields.every(isNonEmptyString) ||
    new Set(value.facetFields).size !== value.facetFields.length
  ) {
    return false;
  }
  if (value.sort !== null) {
    if (!isRecord(value.sort)) return false;
    if (
      !isNonEmptyString(value.sort.field) ||
      (value.sort.direction !== "asc" &&
        value.sort.direction !== "desc")
    ) {
      return false;
    }
  }
  return (
    value.pageCursor === null ||
    typeof value.pageCursor === "string"
  );
}

function validDatasetValue(value: unknown): value is DatasetValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    isFiniteNumber(value)
  ) {
    return true;
  }
  if (!isRecord(value) || value.type !== "Point") return false;
  if (!Array.isArray(value.coordinates)) return false;
  const [longitude, latitude] = value.coordinates;
  return (
    value.coordinates.length === 2 &&
    isFiniteNumber(longitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    isFiniteNumber(latitude) &&
    latitude >= -90 &&
    latitude <= 90
  );
}

function validClusterCount(
  value: unknown,
  pointCount: number,
): boolean {
  return (
    value === null ||
    (isPositiveInteger(value) &&
      value <= Math.max(1, pointCount))
  );
}

function validDatasetPayload(payload: unknown): boolean {
  if (!isRecord(payload)) return false;
  if (!isRecord(payload.source)) return false;
  const source = payload.source;
  if (
    !isNonEmptyString(source.catalogEntryId) ||
    !isNonEmptyString(source.title) ||
    !isNonEmptyString(source.provider) ||
    !validExploration(source.exploration) ||
    !isNonNegativeInteger(source.representedRowCount) ||
    !isNonNegativeInteger(source.totalRowCount) ||
    source.representedRowCount > source.totalRowCount ||
    !isNonEmptyString(source.fetchedAt)
  ) {
    return false;
  }
  if (!Array.isArray(payload.fields)) return false;
  if (
    payload.fields.length === 0 ||
    !payload.fields.every(isNonEmptyString) ||
    new Set(payload.fields).size !== payload.fields.length
  ) {
    return false;
  }
  const fields = new Set(payload.fields);
  if (!Array.isArray(payload.points)) return false;
  const pointsValid = payload.points.every((point) => {
    if (!isRecord(point) || !isRecord(point.row)) return false;
    if (
      !isFiniteNumber(point.longitude) ||
      point.longitude < -180 ||
      point.longitude > 180 ||
      !isFiniteNumber(point.latitude) ||
      point.latitude < -90 ||
      point.latitude > 90
    ) {
      return false;
    }
    return Object.entries(point.row).every(
      ([field, value]) =>
        fields.has(field) && validDatasetValue(value),
    );
  });
  if (!pointsValid) return false;
  if (!isRecord(payload.presentation)) return false;
  const presentation = payload.presentation;
  if (
    typeof presentation.color !== "string" ||
    !/^#[0-9a-fA-F]{6}$/.test(presentation.color) ||
    typeof presentation.tooltipsEnabled !== "boolean" ||
    !Array.isArray(presentation.tooltipFields) ||
    !presentation.tooltipFields.every(isNonEmptyString) ||
    new Set(presentation.tooltipFields).size !==
      presentation.tooltipFields.length ||
    typeof presentation.clusteringEnabled !== "boolean" ||
    (presentation.clusterMethod !== "elbow" &&
      presentation.clusterMethod !== "silhouette") ||
    !validClusterCount(
      presentation.automaticClusterCount,
      payload.points.length,
    ) ||
    !validClusterCount(
      presentation.clusterCountOverride,
      payload.points.length,
    ) ||
    !isFiniteNumber(presentation.clusterVisualScale) ||
    presentation.clusterVisualScale < 0.1 ||
    presentation.clusterVisualScale > 5
  ) {
    return false;
  }
  if (presentation.clusteringEnabled) {
    const count =
      presentation.clusterCountOverride ??
      presentation.automaticClusterCount;
    if (payload.points.length === 0 || count === null) {
      return false;
    }
  }
  return true;
}

export function validateLayerProject(
  input: unknown,
): LayerProjectValidation {
  if (!isRecord(input)) {
    return { ok: false, error: "Project must be an object." };
  }
  if (input.schemaVersion !== layerProjectSchemaVersion) {
    return {
      ok: false,
      error: "Project is not in the current format.",
    };
  }
  if (
    !isNonEmptyString(input.id) ||
    !isNonEmptyString(input.name) ||
    !isNonEmptyString(input.createdAt) ||
    !isNonEmptyString(input.updatedAt)
  ) {
    return {
      ok: false,
      error: "Project metadata is incomplete.",
    };
  }
  if (!isRecord(input.baseMap)) {
    return { ok: false, error: "Project baseMap is required." };
  }
  if (
    input.baseMap.kind !== "osm" &&
    input.baseMap.kind !== "natural-earth"
  ) {
    return {
      ok: false,
      error: "Project baseMap kind is unsupported.",
    };
  }
  if (
    input.baseMap.style !== undefined &&
    typeof input.baseMap.style !== "string"
  ) {
    return {
      ok: false,
      error: "Project baseMap style must be a string.",
    };
  }
  if (!Array.isArray(input.layers)) {
    return { ok: false, error: "Project layers must be an array." };
  }
  const layers = input.layers.filter(
    (layer) => !(isRecord(layer) && layer.kind === "labels"),
  );
  const style = input.baseMap.style;
  const baseMap =
    typeof style === "string"
      ? { ...input.baseMap, style: style.replace(/-nolabels$/, "") }
      : input.baseMap;
  const warnings: string[] = [];
  if (
    baseMap.kind === "osm" &&
    typeof baseMap.style === "string" &&
    !knownOsmStyles.has(baseMap.style)
  ) {
    warnings.push(
      "Unknown OSM style preserved: " + baseMap.style,
    );
  }
  const ids = new Set<string>();
  for (const layer of layers) {
    if (!isRecord(layer)) {
      return { ok: false, error: "Design layer must be an object." };
    }
    if (
      !isNonEmptyString(layer.id) ||
      !isNonEmptyString(layer.name) ||
      !isNonEmptyString(layer.kind) ||
      typeof layer.visible !== "boolean" ||
      typeof layer.opacity !== "number" ||
      layer.opacity < 0 ||
      layer.opacity > 1 ||
      !("payload" in layer)
    ) {
      return {
        ok: false,
        error: "Design layer envelope is incomplete.",
      };
    }
    if (ids.has(layer.id)) {
      return {
        ok: false,
        error: "Duplicate design layer id: " + layer.id,
      };
    }
    ids.add(layer.id);
    if (
      layer.kind === "dataset-catalog" &&
      !validDatasetPayload(layer.payload)
    ) {
      return {
        ok: false,
        error: "Dataset Catalog layer payload is invalid.",
      };
    }
  }
  const syncInput = input.syncByCatalogEntryId;
  if (
    syncInput !== undefined &&
    (!isRecord(syncInput) ||
      Object.entries(syncInput).some(
        ([catalogEntryId, enabled]) =>
          !isNonEmptyString(catalogEntryId) ||
          typeof enabled !== "boolean",
      ))
  ) {
    return {
      ok: false,
      error: "Project dataset source sync settings are invalid.",
    };
  }
  const catalogEntryIds = new Set(
    (layers as DesignLayer[])
      .filter(isDatasetLayer)
      .map((layer) => layer.payload.source.catalogEntryId),
  );
  const syncEntries: readonly (readonly [string, boolean])[] =
    syncInput === undefined
      ? []
      : (
          Object.entries(syncInput) as [string, boolean][]
        ).filter(([catalogEntryId]) =>
          catalogEntryIds.has(catalogEntryId),
        );
  const syncByCatalogEntryId:
    | Readonly<Record<string, boolean>>
    | undefined =
    syncEntries.length === 0
      ? undefined
      : Object.fromEntries(syncEntries);
  const projectInput = Object.fromEntries(
    Object.entries(input).filter(
      ([key]) => key !== "syncByCatalogEntryId",
    ),
  ) as LayerProject;
  return {
    ok: true,
    project: {
      ...projectInput,
      baseMap: baseMap as BaseMap,
      layers: layers as DesignLayer[],
      ...(syncByCatalogEntryId === undefined
        ? {}
        : { syncByCatalogEntryId }),
    },
    warnings,
  };
}

export function isSupportedLayer(layer: DesignLayer): boolean {
  return layer.kind === "dataset-catalog";
}

export function visibleDesignLayers(
  project: LayerProject,
): readonly DesignLayer[] {
  return project.layers.filter((layer) => layer.visible);
}

export function previewDesignLayer(
  project: LayerProject,
  selectedLayerId: string | null,
): DesignLayer | null {
  if (selectedLayerId === null) return null;
  return (
    project.layers.find(
      (layer) => layer.id === selectedLayerId,
    ) ?? null
  );
}

export function catalogueMetadataFor(
  project: LayerProject,
  sourceProjectId?: string,
): CatalogueMetadata {
  return {
    id: project.id,
    name: project.name,
    updatedAt: project.updatedAt,
    schemaVersion: project.schemaVersion,
    ...(sourceProjectId ? { sourceProjectId } : {}),
  };
}

export type DatasetLayerMetadataPayload = {
  readonly source: DatasetLayerSource;
  readonly fields: readonly string[];
  readonly pointCount: number;
  readonly presentation: DatasetLayerPresentation;
};

export type DatasetLayerMetadata = Omit<
  DatasetDesignLayer,
  "payload"
> & {
  readonly payload: DatasetLayerMetadataPayload;
};

export type ProjectLayerMetadata =
  | DatasetLayerMetadata
  | DesignLayer;

export type ProjectExportArtifact = {
  readonly format: typeof projectExportFormat;
  readonly formatVersion: typeof projectExportVersion;
  readonly schemaVersion: typeof layerProjectSchemaVersion;
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly baseMap: BaseMap;
  readonly layers: readonly ProjectLayerMetadata[];
  readonly syncByCatalogEntryId?: Readonly<
    Record<string, boolean>
  >;
};

export function projectExportArtifact(
  project: LayerProject,
): ProjectExportArtifact {
  return {
    format: projectExportFormat,
    formatVersion: projectExportVersion,
    schemaVersion: project.schemaVersion,
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    baseMap: project.baseMap,
    layers: project.layers
      .filter((layer) => layer.kind !== "labels")
      .map(shareLayerMetadata),
    ...(project.syncByCatalogEntryId === undefined
      ? {}
      : {
          syncByCatalogEntryId:
            project.syncByCatalogEntryId,
        }),
  };
}

function shareLayerMetadata(
  layer: DesignLayer,
): ProjectLayerMetadata {
  const base = {
    id: layer.id,
    name: layer.name,
    kind: layer.kind,
    visible: layer.visible,
    opacity: layer.opacity,
  };
  if (isDatasetLayer(layer)) {
    return {
      ...base,
      payload: {
        source: layer.payload.source,
        fields: layer.payload.fields,
        pointCount: layer.payload.points.length,
        presentation: layer.payload.presentation,
      },
    };
  }
  return { ...base, payload: layer.payload };
}

export function shareParamsForProject(
  project: LayerProject,
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("schemaVersion", String(project.schemaVersion));
  params.set("projectId", project.id);
  params.set("projectName", project.name);
  params.set("createdAt", project.createdAt);
  params.set("updatedAt", project.updatedAt);
  params.set("baseMapKind", project.baseMap.kind);
  if (project.baseMap.style !== undefined) {
    params.set("baseMapStyle", project.baseMap.style);
  }
  const layers = project.layers.filter(
    (layer) => layer.kind !== "labels",
  );
  if (project.syncByCatalogEntryId !== undefined) {
    params.set(
      "syncByCatalogEntryId",
      JSON.stringify(project.syncByCatalogEntryId),
    );
  }
  params.set("layerCount", String(layers.length));
  params.set(
    "layers",
    JSON.stringify(layers.map(shareLayerMetadata)),
  );
  return params;
}

export type SharedDatasetLayerRestore = {
  readonly layerId: string;
  readonly pointCount: number;
  readonly presentation: DatasetLayerPresentation;
};

export type SharedProjectRestore = {
  readonly project: LayerProject;
  readonly datasetLayers: readonly SharedDatasetLayerRestore[];
};

function restoreFromLayerMetadata(
  value: unknown,
): {
  readonly layers: unknown[];
  readonly datasetLayers: SharedDatasetLayerRestore[];
} | null {
  if (!Array.isArray(value)) return null;
  const datasetLayers: SharedDatasetLayerRestore[] = [];
  const layers = value.map((layer) => {
    if (!isRecord(layer)) return layer;
    if (layer.kind !== "dataset-catalog") return layer;
    if (!isRecord(layer.payload)) return layer;
    const presentation = isRecord(
      layer.payload.presentation,
    )
      ? layer.payload.presentation
      : null;
    if (presentation !== null && isNonEmptyString(layer.id)) {
      const source = isRecord(layer.payload.source)
        ? layer.payload.source
        : null;
      const representedRowCount =
        source !== null &&
        isNonNegativeInteger(source.representedRowCount)
          ? source.representedRowCount
          : 0;
      const pointCount = isNonNegativeInteger(
        layer.payload.pointCount,
      )
        ? layer.payload.pointCount
        : representedRowCount;
      datasetLayers.push({
        layerId: layer.id,
        pointCount,
        presentation:
          presentation as DatasetLayerPresentation,
      });
    }
    const placeholderPresentation =
      presentation === null
        ? layer.payload.presentation
        : {
            ...presentation,
            clusteringEnabled: false,
            automaticClusterCount: isPositiveInteger(
              presentation.automaticClusterCount,
            )
              ? 1
              : presentation.automaticClusterCount,
            clusterCountOverride: isPositiveInteger(
              presentation.clusterCountOverride,
            )
              ? 1
              : presentation.clusterCountOverride,
          };
    return {
      ...layer,
      payload: {
        source: layer.payload.source,
        fields: layer.payload.fields,
        points: [],
        presentation: placeholderPresentation,
      },
    };
  });
  return { layers, datasetLayers };
}

export function sharedProjectRestoreFromParams(
  params: URLSearchParams,
): SharedProjectRestore | null {
  if (
    params.get("schemaVersion") !==
    String(layerProjectSchemaVersion)
  ) {
    return null;
  }
  const layersText = params.get("layers");
  if (layersText === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(layersText);
  } catch {
    return null;
  }
  const restoredLayers =
    restoreFromLayerMetadata(parsed);
  if (restoredLayers === null) return null;
  const { layers, datasetLayers } = restoredLayers;
  const style = params.get("baseMapStyle");
  const syncText = params.get("syncByCatalogEntryId");
  let syncByCatalogEntryId: unknown;
  if (syncText !== null) {
    try {
      syncByCatalogEntryId = JSON.parse(syncText);
    } catch {
      return null;
    }
  }
  const candidate = {
    schemaVersion: layerProjectSchemaVersion,
    id: params.get("projectId") ?? "",
    name: params.get("projectName") ?? "",
    createdAt: params.get("createdAt") ?? "",
    updatedAt: params.get("updatedAt") ?? "",
    baseMap: {
      kind: params.get("baseMapKind") ?? "",
      ...(style === null ? {} : { style }),
    },
    layers,
    ...(syncText === null ? {} : { syncByCatalogEntryId }),
  };
  const validation = validateLayerProject(candidate);
  return validation.ok
    ? { project: validation.project, datasetLayers }
    : null;
}

export type ProjectExportRestoreResult =
  | {
      readonly ok: true;
      readonly restore: SharedProjectRestore;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export function parseProjectExportArtifact(
  value: unknown,
): ProjectExportRestoreResult | null {
  if (
    !isRecord(value) ||
    value.format !== projectExportFormat
  ) {
    return null;
  }
  if (value.formatVersion !== projectExportVersion) {
    return {
      ok: false,
      error:
        "Project export format version is not supported.",
    };
  }
  if (
    value.schemaVersion !== layerProjectSchemaVersion
  ) {
    return {
      ok: false,
      error:
        "Project export schema version is not supported.",
    };
  }
  const restoredLayers = restoreFromLayerMetadata(
    value.layers,
  );
  if (restoredLayers === null) {
    return {
      ok: false,
      error: "Project export layers are invalid.",
    };
  }
  const candidate = {
    schemaVersion: layerProjectSchemaVersion,
    id: value.id,
    name: value.name,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    baseMap: value.baseMap,
    layers: restoredLayers.layers,
    ...(value.syncByCatalogEntryId === undefined
      ? {}
      : {
          syncByCatalogEntryId:
            value.syncByCatalogEntryId,
        }),
  };
  const validation = validateLayerProject(candidate);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }
  return {
    ok: true,
    restore: {
      project: validation.project,
      datasetLayers: restoredLayers.datasetLayers,
    },
  };
}
