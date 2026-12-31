import { chooseClusterCount } from "../model/kmeans";
import {
  catalogueMetadataFor,
  effectiveClusterCount,
  isDatasetLayer,
  isSupportedLayer,
  layerProjectSchemaVersion,
  validateLayerProject,
  type BaseMap,
  type CatalogueMetadata,
  type ClusterMethod,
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
  const layer: DesignLayer = {
    id: layerId,
    name,
    kind: "dataset-catalog",
    visible: true,
    opacity: 1,
    payload,
  };
  const next = {
    ...project,
    layers: [
      ...project.layers.filter((item) => item.id !== layerId),
      layer,
    ],
  };
  const validation = validateLayerProject(next);
  if (!validation.ok) {
    return result({ ...model, error: validation.error });
  }
  return result({
    ...editDraft(model, next, null),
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

export function setDatasetLayerTooltipsEnabled(
  model: DesignerModel,
  layerId: string,
  enabled: boolean,
): DesignerResult {
  return mapDatasetPresentation(
    model,
    layerId,
    (presentation) => {
      const nextEnabled =
        enabled && !presentation.clusteringEnabled;
      return presentation.tooltipsEnabled === nextEnabled
        ? presentation
        : { ...presentation, tooltipsEnabled: nextEnabled };
    },
    null,
  );
}

export function setDatasetLayerTooltipField(
  model: DesignerModel,
  layerId: string,
  field: string,
  selected: boolean,
): DesignerResult {
  return mapDatasetPresentation(
    model,
    layerId,
    (presentation, payload) => {
      if (!payload.fields.includes(field)) {
        return presentation;
      }
      const fields = new Set(presentation.tooltipFields);
      if (selected) {
        fields.add(field);
      } else {
        fields.delete(field);
      }
      const tooltipFields = payload.fields.filter((item) =>
        fields.has(item),
      );
      return tooltipFields.length ===
        presentation.tooltipFields.length &&
        tooltipFields.every(
          (item, index) =>
            item === presentation.tooltipFields[index],
        )
        ? presentation
        : { ...presentation, tooltipFields };
    },
    null,
  );
}

export function setDatasetLayerClusteringEnabled(
  model: DesignerModel,
  layerId: string,
  enabled: boolean,
): DesignerResult {
  const project = currentProject(model);
  const layer = project?.layers.find(
    (item) => item.id === layerId,
  );
  if (layer === undefined || !isDatasetLayer(layer)) {
    return result(model);
  }
  if (enabled && layer.payload.points.length === 0) {
    return result({
      ...model,
      error: "Dataset layer has no points to cluster.",
    });
  }
  return mapDatasetPresentation(
    model,
    layerId,
    (presentation, payload) =>
      enabled
        ? {
            ...presentation,
            clusteringEnabled: true,
            tooltipsEnabled: false,
            automaticClusterCount: chooseClusterCount(
              payload.points,
              presentation.clusterMethod,
            ),
            clusterCountOverride: null,
          }
        : presentation.clusteringEnabled
          ? { ...presentation, clusteringEnabled: false }
          : presentation,
    null,
  );
}

export function setDatasetLayerClusterMethod(
  model: DesignerModel,
  layerId: string,
  method: ClusterMethod,
): DesignerResult {
  return mapDatasetPresentation(
    model,
    layerId,
    (presentation, payload) => {
      if (presentation.clusterMethod === method) {
        return presentation;
      }
      return presentation.clusteringEnabled
        ? {
            ...presentation,
            clusterMethod: method,
            automaticClusterCount: chooseClusterCount(
              payload.points,
              method,
            ),
            clusterCountOverride: null,
          }
        : { ...presentation, clusterMethod: method };
    },
    null,
  );
}

export function adjustDatasetLayerClusterCount(
  model: DesignerModel,
  layerId: string,
  delta: -1 | 1,
): DesignerResult {
  return mapDatasetPresentation(
    model,
    layerId,
    (presentation, payload) => {
      if (!presentation.clusteringEnabled) {
        return presentation;
      }
      const current = effectiveClusterCount(presentation);
      if (current === null) return presentation;
      const next = Math.min(
        payload.points.length,
        Math.max(1, current + delta),
      );
      if (next === current) return presentation;
      return {
        ...presentation,
        clusterCountOverride:
          next === presentation.automaticClusterCount
            ? null
            : next,
      };
    },
    null,
  );
}

export function setDatasetLayerClusterVisualScale(
  model: DesignerModel,
  layerId: string,
  scale: number,
): DesignerResult {
  if (!Number.isFinite(scale)) return result(model);
  const clamped = Math.min(5, Math.max(0.1, scale));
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

export function deleteLayer(
  model: DesignerModel,
  layerId: string,
): DesignerResult {
  const project = currentProject(model);
  if (project === null) return result(model);
  const next = {
    ...project,
    layers: project.layers.filter(
      (layer) => layer.id !== layerId,
    ),
  };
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
