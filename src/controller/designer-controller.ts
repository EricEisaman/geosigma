import { chooseClusterCount } from "../model/kmeans";
import {
  catalogueMetadataFor,
  datasetSourceSyncEnabled,
  effectiveClusterCount,
  isDatasetLayer,
  isSupportedLayer,
  layerProjectSchemaVersion,
  validateLayerProject,
  type BaseMap,
  type CatalogueMetadata,
  type ClusterMethod,
  type DatasetDesignLayer,
  type DatasetLayerPayload,
  type DatasetLayerPresentation,
  type DesignLayer,
  type DesignerModel,
  type LayerProject,
} from "../model/layer-project";

export type DesignerEffect =
  | {
      readonly type: "store-project";
      readonly project: LayerProject;
      readonly catalogue: CatalogueMetadata;
    }
  | {
      readonly type: "load-project";
      readonly projectId: string;
    }
  | {
      readonly type: "export-project";
      readonly project: LayerProject;
    };

export type DesignerResult = {
  readonly model: DesignerModel;
  readonly effects: readonly DesignerEffect[];
};

function result(
  model: DesignerModel,
  effects: readonly DesignerEffect[] = [],
): DesignerResult {
  return { model, effects };
}

function upsertCatalogue(
  catalogue: readonly CatalogueMetadata[],
  entry: CatalogueMetadata,
): readonly CatalogueMetadata[] {
  return [
    ...catalogue.filter((item) => item.id !== entry.id),
    entry,
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function initialDesignerModel(): DesignerModel {
  return {
    catalogue: [],
    activeProject: null,
    draftProject: null,
    pendingSaveProject: null,
    selectedLayerId: null,
    previewMode: false,
    historyPast: [],
    historyFuture: [],
    coalesceKey: null,
    storageStatus: "unknown",
    storagePersisted: null,
    storageUsage: null,
    storageQuota: null,
    runtimeBaseMapStatus: null,
    warnings: [],
    error: null,
    prompt: null,
  };
}

export function createProject(
  model: DesignerModel,
  input: {
    readonly id: string;
    readonly name: string;
    readonly now: string;
  },
): DesignerResult {
  if (model.draftProject !== null) {
    return result({ ...model, prompt: "save-or-discard" });
  }
  const project: LayerProject = {
    schemaVersion: 2,
    id: input.id,
    name: input.name,
    createdAt: input.now,
    updatedAt: input.now,
    baseMap: { kind: "osm", style: "voyager" },
    layers: [],
  };
  const catalogue = catalogueMetadataFor(project);
  return result(
    {
      ...model,
      catalogue: upsertCatalogue(model.catalogue, catalogue),
      activeProject: project,
      draftProject: null,
      pendingSaveProject: null,
      selectedLayerId: null,
      previewMode: false,
      historyPast: [],
      historyFuture: [],
      coalesceKey: null,
      error: null,
      prompt: null,
    },
    [{ type: "store-project", project, catalogue }],
  );
}

function currentProject(
  model: DesignerModel,
): LayerProject | null {
  return model.draftProject ?? model.activeProject;
}

function editDraft(
  model: DesignerModel,
  nextDraft: LayerProject,
  coalesceKey: string | null,
): DesignerModel {
  const current = currentProject(model);
  if (current === null || nextDraft === current) {
    return model;
  }
  const coalesce =
    coalesceKey !== null && coalesceKey === model.coalesceKey;
  return {
    ...model,
    draftProject: nextDraft,
    historyPast: coalesce
      ? model.historyPast
      : [...model.historyPast, current],
    historyFuture: [],
    coalesceKey,
    error: null,
    prompt: null,
  };
}

function mapLayer(
  project: LayerProject,
  layerId: string,
  update: (layer: DesignLayer) => DesignLayer,
): LayerProject {
  let changed = false;
  const layers = project.layers.map((layer) => {
    if (layer.id !== layerId) return layer;
    const next = update(layer);
    if (next !== layer) changed = true;
    return next;
  });
  return changed ? { ...project, layers } : project;
}

export function selectLayer(
  model: DesignerModel,
  layerId: string | null,
): DesignerResult {
  return result({
    ...model,
    selectedLayerId: layerId,
    coalesceKey: null,
  });
}

export function setPreviewMode(
  model: DesignerModel,
  previewMode: boolean,
): DesignerResult {
  const project = currentProject(model);
  const layer = project?.layers.find(
    (item) => item.id === model.selectedLayerId,
  );
  if (
    previewMode &&
    (layer === undefined || !isSupportedLayer(layer))
  ) {
    return result({
      ...model,
      previewMode: false,
      error: "Preview requires a supported selected layer.",
    });
  }
  return result({
    ...model,
    previewMode,
    coalesceKey: null,
    error: null,
  });
}

export function renameLayer(
  model: DesignerModel,
  layerId: string,
  name: string,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const next = mapLayer(project, layerId, (layer) =>
    layer.name === name ? layer : { ...layer, name },
  );
  return result(
    editDraft(model, next, "layer:" + layerId + ":name"),
  );
}

export function clearCoalesce(
  model: DesignerModel,
): DesignerResult {
  return result({ ...model, coalesceKey: null });
}

export function setLayerVisible(
  model: DesignerModel,
  layerId: string,
  visible: boolean,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  return result(
    editDraft(
      model,
      mapLayer(project, layerId, (layer) =>
        layer.visible === visible
          ? layer
          : { ...layer, visible },
      ),
      null,
    ),
  );
}

export function setLayerOpacity(
  model: DesignerModel,
  layerId: string,
  opacity: number,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const clamped = Math.min(1, Math.max(0, opacity));
  return result(
    editDraft(
      model,
      mapLayer(project, layerId, (layer) =>
        layer.opacity === clamped
          ? layer
          : { ...layer, opacity: clamped },
      ),
      null,
    ),
  );
}

function datasetLayerById(
  project: LayerProject,
  layerId: string,
): DatasetDesignLayer | null {
  const layer = project.layers.find(
    (item) => item.id === layerId,
  );
  return layer !== undefined && isDatasetLayer(layer)
    ? layer
    : null;
}

function sameSourceLayers(
  project: LayerProject,
  catalogEntryId: string,
): readonly DatasetDesignLayer[] {
  return project.layers.filter(
    (layer): layer is DatasetDesignLayer =>
      isDatasetLayer(layer) &&
      layer.payload.source.catalogEntryId === catalogEntryId,
  );
}

function sameTooltipFields(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((field, index) => field === right[index])
  );
}

function clampedClusterCount(
  value: number | null,
  pointCount: number,
): number | null {
  return value === null || pointCount === 0
    ? null
    : Math.min(value, pointCount);
}

function syncedPresentationForLayer(
  source: DatasetLayerPresentation,
  pointCount: number,
): DatasetLayerPresentation {
  const automaticClusterCount = clampedClusterCount(
    source.automaticClusterCount,
    pointCount,
  );
  const clusterCountOverride = clampedClusterCount(
    source.clusterCountOverride,
    pointCount,
  );
  return {
    ...source,
    clusteringEnabled:
      source.clusteringEnabled &&
      pointCount > 0 &&
      (clusterCountOverride ?? automaticClusterCount) !== null,
    automaticClusterCount,
    clusterCountOverride,
  };
}

function samePresentation(
  left: DatasetLayerPresentation,
  right: DatasetLayerPresentation,
): boolean {
  return (
    left.color === right.color &&
    left.tooltipsEnabled === right.tooltipsEnabled &&
    sameTooltipFields(left.tooltipFields, right.tooltipFields) &&
    left.clusteringEnabled === right.clusteringEnabled &&
    left.clusterMethod === right.clusterMethod &&
    left.automaticClusterCount === right.automaticClusterCount &&
    left.clusterCountOverride === right.clusterCountOverride &&
    left.clusterVisualScale === right.clusterVisualScale
  );
}

function withSyncedPresentation(
  project: LayerProject,
  catalogEntryId: string,
  source: DatasetLayerPresentation,
): LayerProject {
  let changed = false;
  const layers = project.layers.map((layer) => {
    if (
      !isDatasetLayer(layer) ||
      layer.payload.source.catalogEntryId !== catalogEntryId
    ) {
      return layer;
    }
    const presentation = syncedPresentationForLayer(
      source,
      layer.payload.points.length,
    );
    if (samePresentation(layer.payload.presentation, presentation)) {
      return layer;
    }
    changed = true;
    return {
      ...layer,
      payload: {
        ...layer.payload,
        presentation,
      },
    };
  });
  return changed ? { ...project, layers } : project;
}

export function addDatasetLayer(
  model: DesignerModel,
  layerId: string,
  name: string,
  payload: DatasetLayerPayload,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) {
    return result({
      ...model,
      error:
        "Create or open a Data Designer project before adding a layer.",
    });
  }
  const catalogEntryId = payload.source.catalogEntryId;
  const existing = sameSourceLayers(
    project,
    catalogEntryId,
  ).filter((layer) => layer.id !== layerId);
  const syncEnabled = datasetSourceSyncEnabled(
    project,
    catalogEntryId,
  );
  const sourcePresentation =
    existing[0]?.payload.presentation;
  const nextPayload =
    syncEnabled && sourcePresentation !== undefined
      ? {
          ...payload,
          presentation: syncedPresentationForLayer(
            sourcePresentation,
            payload.points.length,
          ),
        }
      : payload;
  const layer: DesignLayer = {
    id: layerId,
    name,
    kind: "dataset-catalog",
    visible: true,
    opacity: 1,
    payload: nextPayload,
  };
  let next: LayerProject = {
    ...project,
    layers: [
      ...project.layers.filter((item) => item.id !== layerId),
      layer,
    ],
  };
  if (syncEnabled && sourcePresentation !== undefined) {
    next = withSyncedPresentation(
      next,
      catalogEntryId,
      sourcePresentation,
    );
  }
  const validation = validateLayerProject(next);
  if (!validation.ok) {
    return result({ ...model, error: validation.error });
  }
  return result({
    ...editDraft(model, validation.project, null),
    selectedLayerId: layerId,
  });
}

function mapDatasetLayer(
  model: DesignerModel,
  layerId: string,
  update: (
    payload: DatasetLayerPayload,
  ) => DatasetLayerPayload,
  coalesceKey: string | null,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const next = mapLayer(project, layerId, (layer) => {
    if (!isDatasetLayer(layer)) return layer;
    const payload = update(layer.payload);
    return payload === layer.payload
      ? layer
      : { ...layer, payload };
  });
  return result(editDraft(model, next, coalesceKey));
}

function mapDatasetPresentation(
  model: DesignerModel,
  layerId: string,
  update: (
    presentation: DatasetLayerPresentation,
    payload: DatasetLayerPayload,
  ) => DatasetLayerPresentation,
  coalesceKey: string | null,
): DesignerResult {
  return mapDatasetLayer(
    model,
    layerId,
    (payload) => {
      const presentation = update(
        payload.presentation,
        payload,
      );
      return presentation === payload.presentation
        ? payload
        : { ...payload, presentation };
    },
    coalesceKey,
  );
}

export function setDatasetLayerColor(
  model: DesignerModel,
  layerId: string,
  color: string,
): DesignerResult {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    return result(model);
  }
  const normalized = color.toLowerCase();
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      (presentation) =>
        presentation.color === normalized
          ? presentation
          : { ...presentation, color: normalized },
      "layer:" + layerId + ":color",
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(project, catalogEntryId, {
        ...layer.payload.presentation,
        color: normalized,
      }),
      "dataset-source:" + catalogEntryId + ":color",
    ),
  );
}

export function setDatasetLayerTooltipsEnabled(
  model: DesignerModel,
  layerId: string,
  enabled: boolean,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      (presentation) =>
        presentation.tooltipsEnabled === enabled
          ? presentation
          : { ...presentation, tooltipsEnabled: enabled },
      null,
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(project, catalogEntryId, {
        ...layer.payload.presentation,
        tooltipsEnabled: enabled,
      }),
      null,
    ),
  );
}

export function setDatasetLayerSyncEnabled(
  model: DesignerModel,
  layerId: string,
  enabled: boolean,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  const catalogEntryId = layer.payload.source.catalogEntryId;
  const currentEnabled = datasetSourceSyncEnabled(
    project,
    catalogEntryId,
  );
  let next = project;
  if (currentEnabled !== enabled) {
    next = {
      ...project,
      syncByCatalogEntryId: {
        ...project.syncByCatalogEntryId,
        [catalogEntryId]: enabled,
      },
    };
  }
  if (enabled) {
    next = withSyncedPresentation(
      next,
      catalogEntryId,
      layer.payload.presentation,
    );
  }
  return result(editDraft(model, next, null));
}

export function setDatasetLayerTooltipField(
  model: DesignerModel,
  layerId: string,
  field: string,
  selected: boolean,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (
    layer === null ||
    !layer.payload.fields.includes(field)
  ) {
    return result(model);
  }
  const presentation = layer.payload.presentation;
  const fields = new Set(presentation.tooltipFields);
  if (selected) {
    fields.add(field);
  } else {
    fields.delete(field);
  }
  const tooltipFields = [
    ...layer.payload.fields.filter((item) =>
      fields.has(item),
    ),
    ...presentation.tooltipFields.filter(
      (item) =>
        !layer.payload.fields.includes(item) &&
        fields.has(item),
    ),
  ];
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      (current) =>
        sameTooltipFields(current.tooltipFields, tooltipFields)
          ? current
          : { ...current, tooltipFields },
      null,
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(project, catalogEntryId, {
        ...presentation,
        tooltipFields,
      }),
      null,
    ),
  );
}

export function setDatasetLayerClusteringEnabled(
  model: DesignerModel,
  layerId: string,
  enabled: boolean,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  if (enabled && layer.payload.points.length === 0) {
    return result({
      ...model,
      error: "Dataset layer has no points to cluster.",
    });
  }
  const presentation = layer.payload.presentation;
  const nextPresentation = enabled
    ? {
        ...presentation,
        clusteringEnabled: true,
        automaticClusterCount: chooseClusterCount(
          layer.payload.points,
          presentation.clusterMethod,
        ),
        clusterCountOverride: null,
      }
    : presentation.clusteringEnabled
      ? { ...presentation, clusteringEnabled: false }
      : presentation;
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      () => nextPresentation,
      null,
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(
        project,
        catalogEntryId,
        nextPresentation,
      ),
      null,
    ),
  );
}

export function setDatasetLayerClusterMethod(
  model: DesignerModel,
  layerId: string,
  method: ClusterMethod,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  const presentation = layer.payload.presentation;
  const nextPresentation =
    presentation.clusterMethod === method
      ? presentation
      : presentation.clusteringEnabled
        ? {
            ...presentation,
            clusterMethod: method,
            automaticClusterCount: chooseClusterCount(
              layer.payload.points,
              method,
            ),
            clusterCountOverride: null,
          }
        : { ...presentation, clusterMethod: method };
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      () => nextPresentation,
      null,
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(
        project,
        catalogEntryId,
        nextPresentation,
      ),
      null,
    ),
  );
}

export function adjustDatasetLayerClusterCount(
  model: DesignerModel,
  layerId: string,
  delta: -1 | 1,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  const presentation = layer.payload.presentation;
  let nextPresentation = presentation;
  if (
    presentation.clusteringEnabled &&
    layer.payload.points.length > 0
  ) {
    const current = effectiveClusterCount(presentation);
    if (current !== null) {
      const next = Math.min(
        layer.payload.points.length,
        Math.max(1, current + delta),
      );
      if (next !== current) {
        nextPresentation = {
          ...presentation,
          clusterCountOverride:
            next === presentation.automaticClusterCount
              ? null
              : next,
        };
      }
    }
  }
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      () => nextPresentation,
      null,
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(
        project,
        catalogEntryId,
        nextPresentation,
      ),
      null,
    ),
  );
}

export function setDatasetLayerClusterVisualScale(
  model: DesignerModel,
  layerId: string,
  scale: number,
): DesignerResult {
  if (!Number.isFinite(scale)) return result(model);
  const clamped = Math.min(5, Math.max(0.1, scale));
  const project = currentProject(model);
  if (project === null) return result(model);
  const layer = datasetLayerById(project, layerId);
  if (layer === null) return result(model);
  const catalogEntryId = layer.payload.source.catalogEntryId;
  if (!datasetSourceSyncEnabled(project, catalogEntryId)) {
    return mapDatasetPresentation(
      model,
      layerId,
      (presentation) =>
        presentation.clusterVisualScale === clamped
          ? presentation
          : {
              ...presentation,
              clusterVisualScale: clamped,
            },
      "layer:" + layerId + ":cluster-visual-scale",
    );
  }
  return result(
    editDraft(
      model,
      withSyncedPresentation(project, catalogEntryId, {
        ...layer.payload.presentation,
        clusterVisualScale: clamped,
      }),
      "dataset-source:" +
        catalogEntryId +
        ":cluster-visual-scale",
    ),
  );
}

function withoutDatasetSourceSync(
  project: LayerProject,
  catalogEntryId: string,
): LayerProject {
  if (
    project.syncByCatalogEntryId?.[catalogEntryId] === undefined
  ) {
    return project;
  }
  const syncByCatalogEntryId = Object.fromEntries(
    Object.entries(project.syncByCatalogEntryId).filter(
      ([id]) => id !== catalogEntryId,
    ),
  );
  const projectInput = Object.fromEntries(
    Object.entries(project).filter(
      ([key]) => key !== "syncByCatalogEntryId",
    ),
  ) as LayerProject;
  return {
    ...projectInput,
    ...(Object.keys(syncByCatalogEntryId).length === 0
      ? {}
      : { syncByCatalogEntryId }),
  };
}

export function deleteLayer(
  model: DesignerModel,
  layerId: string,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const deleted = datasetLayerById(project, layerId);
  let next: LayerProject = {
    ...project,
    layers: project.layers.filter(
      (layer) => layer.id !== layerId,
    ),
  };
  if (deleted !== null) {
    const catalogEntryId =
      deleted.payload.source.catalogEntryId;
    const remains = next.layers.some(
      (layer) =>
        isDatasetLayer(layer) &&
        layer.payload.source.catalogEntryId ===
          catalogEntryId,
    );
    if (!remains) {
      next = withoutDatasetSourceSync(
        next,
        catalogEntryId,
      );
    }
  }
  const edited = editDraft(model, next, null);
  if (model.selectedLayerId !== layerId) {
    return result(edited);
  }
  return result({
    ...edited,
    selectedLayerId: null,
    previewMode: false,
  });
}

export function moveLayer(
  model: DesignerModel,
  layerId: string,
  direction: -1 | 1,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const index = project.layers.findIndex(
    (layer) => layer.id === layerId,
  );
  const target = index + direction;
  if (
    index === -1 ||
    target < 0 ||
    target >= project.layers.length
  ) {
    return result(model);
  }
  const layers = [...project.layers];
  const layer = layers[index];
  const other = layers[target];
  if (layer === undefined || other === undefined) {
    return result(model);
  }
  layers[index] = other;
  layers[target] = layer;
  return result(
    editDraft(model, { ...project, layers }, null),
  );
}

export function setBaseMap(
  model: DesignerModel,
  baseMap: BaseMap,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  return result(
    editDraft(model, { ...project, baseMap }, null),
  );
}

export function undo(model: DesignerModel): DesignerResult {
  const previous =
    model.historyPast[model.historyPast.length - 1];
  const current = model.draftProject;
  if (previous === undefined || current === null) {
    return result(model);
  }
  return result({
    ...model,
    draftProject: previous,
    historyPast: model.historyPast.slice(0, -1),
    historyFuture: [current, ...model.historyFuture],
    coalesceKey: null,
  });
}

export function redo(model: DesignerModel): DesignerResult {
  const next = model.historyFuture[0];
  const current = model.draftProject;
  if (next === undefined || current === null) {
    return result(model);
  }
  return result({
    ...model,
    draftProject: next,
    historyPast: [...model.historyPast, current],
    historyFuture: model.historyFuture.slice(1),
    coalesceKey: null,
  });
}

export function discardDraft(
  model: DesignerModel,
): DesignerResult {
  return result({
    ...model,
    draftProject: null,
    pendingSaveProject: null,
    historyPast: [],
    historyFuture: [],
    coalesceKey: null,
    prompt: null,
    error: null,
  });
}

export function requestSaveDraft(
  model: DesignerModel,
  now: string,
): DesignerResult {
  if (model.draftProject === null) {
    return result({
      ...model,
      error: "No draft to save.",
    });
  }
  const project = { ...model.draftProject, updatedAt: now };
  const catalogue = catalogueMetadataFor(
    project,
    model.catalogue.find((item) => item.id === project.id)
      ?.sourceProjectId,
  );
  return result(
    {
      ...model,
      pendingSaveProject: project,
      storageStatus: "saving",
      error: null,
    },
    [{ type: "store-project", project, catalogue }],
  );
}

export function draftPersisted(
  model: DesignerModel,
): DesignerResult {
  const project = model.pendingSaveProject;
  if (project === null) return result(model);
  const catalogue = catalogueMetadataFor(
    project,
    model.catalogue.find((item) => item.id === project.id)
      ?.sourceProjectId,
  );
  return result({
    ...model,
    catalogue: upsertCatalogue(model.catalogue, catalogue),
    activeProject: project,
    draftProject: null,
    pendingSaveProject: null,
    historyPast: [],
    historyFuture: [],
    coalesceKey: null,
    storageStatus: "ready",
    prompt: null,
    error: null,
  });
}

export function draftPersistFailed(
  model: DesignerModel,
  error: string,
): DesignerResult {
  return result({
    ...model,
    pendingSaveProject: null,
    storageStatus: "error",
    error,
  });
}

export function requestActivateProject(
  model: DesignerModel,
  projectId: string,
): DesignerResult {
  if (model.draftProject !== null) {
    return result({ ...model, prompt: "save-or-discard" });
  }
  return result({ ...model, error: null, prompt: null }, [
    { type: "load-project", projectId },
  ]);
}

export function projectLoaded(
  model: DesignerModel,
  input: unknown,
): DesignerResult {
  if (model.draftProject !== null) {
    return result({ ...model, prompt: "save-or-discard" });
  }
  const validation = validateLayerProject(input);
  if (!validation.ok) {
    return result({ ...model, error: validation.error });
  }
  const project = validation.project;
  const existing = model.catalogue.find(
    (item) => item.id === project.id,
  );
  const catalogue = catalogueMetadataFor(
    project,
    existing?.sourceProjectId,
  );
  return result({
    ...model,
    catalogue: upsertCatalogue(model.catalogue, catalogue),
    activeProject: project,
    draftProject: null,
    pendingSaveProject: null,
    selectedLayerId: project.layers[0]?.id ?? null,
    previewMode: false,
    historyPast: [],
    historyFuture: [],
    coalesceKey: null,
    warnings: validation.warnings,
    error: null,
    prompt: null,
  });
}

export function importProject(
  model: DesignerModel,
  input: unknown,
  newId: string,
  now: string,
): DesignerResult {
  const validation = validateLayerProject(input);
  if (!validation.ok) {
    return result({ ...model, error: validation.error });
  }
  const source = validation.project;
  const project: LayerProject = {
    ...source,
    id: newId,
    createdAt: now,
    updatedAt: now,
  };
  const catalogue = catalogueMetadataFor(project, source.id);
  return result(
    {
      ...model,
      catalogue: upsertCatalogue(model.catalogue, catalogue),
      warnings: validation.warnings,
      error: null,
    },
    [{ type: "store-project", project, catalogue }],
  );
}

export function exportActiveProject(
  model: DesignerModel,
): DesignerResult {
  if (model.activeProject === null) {
    return result({
      ...model,
      error: "No active project to export.",
    });
  }
  return result(model, [
    { type: "export-project", project: model.activeProject },
  ]);
}

export function catalogueLoaded(
  model: DesignerModel,
  catalogue: readonly CatalogueMetadata[],
): DesignerResult {
  const sorted = catalogue
    .filter(
      (item) =>
        item.schemaVersion === layerProjectSchemaVersion,
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const mostRecent = sorted[0];
  const effects =
    model.activeProject === null &&
    model.draftProject === null &&
    model.pendingSaveProject === null &&
    mostRecent !== undefined
      ? [
          {
            type: "load-project",
            projectId: mostRecent.id,
          } as const,
        ]
      : [];
  return result(
    {
      ...model,
      catalogue: sorted,
      storageStatus: "ready",
      error: null,
    },
    effects,
  );
}

export function storageInfoLoaded(
  model: DesignerModel,
  info: {
    readonly persisted: boolean | null;
    readonly usage: number | null;
    readonly quota: number | null;
    readonly status: DesignerModel["storageStatus"];
    readonly error?: string | null;
  },
): DesignerResult {
  return result({
    ...model,
    storagePersisted: info.persisted,
    storageUsage: info.usage,
    storageQuota: info.quota,
    storageStatus: info.status,
    error: info.error ?? model.error,
  });
}

export function projectStored(
  model: DesignerModel,
  projectId: string,
): DesignerResult {
  if (model.pendingSaveProject?.id === projectId) {
    return draftPersisted(model);
  }
  return result({
    ...model,
    storageStatus: "ready",
    error: null,
  });
}

export function projectStoreFailed(
  model: DesignerModel,
  projectId: string,
  error: string,
): DesignerResult {
  if (model.pendingSaveProject?.id === projectId) {
    return draftPersistFailed(model, error);
  }
  return result({
    ...model,
    storageStatus: "error",
    error,
  });
}

export function setDesignerError(
  model: DesignerModel,
  error: string | null,
): DesignerResult {
  return result({ ...model, error });
}
