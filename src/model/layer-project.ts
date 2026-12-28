import type { LabelLayerPayload } from "./label-design";

export const layerProjectSchemaVersion = 1;

export type BaseMap = {
  readonly kind: "osm" | "natural-earth";
  readonly style?: string;
};

export type DesignLayer = {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly visible: boolean;
  readonly opacity: number;
  readonly payload: unknown;
};

export type LabelDesignLayer = DesignLayer & {
  readonly kind: "labels";
  readonly payload: LabelLayerPayload;
};

export type LayerProject = {
  readonly schemaVersion: typeof layerProjectSchemaVersion;
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly baseMap: BaseMap;
  readonly layers: readonly DesignLayer[];
};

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
  "voyager-nolabels",
  "positron",
  "positron-nolabels",
  "dark-matter",
  "dark-matter-nolabels",
]);

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function validLabelPayload(payload: unknown): boolean {
  if (!isRecord(payload) || !Array.isArray(payload.rules)) {
    return false;
  }
  return payload.rules.every((rule) => {
    if (!isRecord(rule) || !isRecord(rule.selector)) {
      return false;
    }
    return (
      isNonEmptyString(rule.id) &&
      (rule.action === "show" || rule.action === "hide") &&
      isNonEmptyString(rule.selector.kind)
    );
  });
}

export function validateLayerProject(
  input: unknown,
): LayerProjectValidation {
  if (!isRecord(input)) {
    return { ok: false, error: "Project must be an object." };
  }
  if (typeof input.schemaVersion !== "number") {
    return {
      ok: false,
      error: "Project schemaVersion is required.",
    };
  }
  if (input.schemaVersion > layerProjectSchemaVersion) {
    return {
      ok: false,
      error:
        "Project schemaVersion " +
        input.schemaVersion +
        " is newer than supported version " +
        layerProjectSchemaVersion +
        ".",
    };
  }
  if (input.schemaVersion !== layerProjectSchemaVersion) {
    return {
      ok: false,
      error:
        "Project schemaVersion " +
        input.schemaVersion +
        " has no migration path.",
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
  const warnings: string[] = [];
  if (
    input.baseMap.kind === "osm" &&
    typeof input.baseMap.style === "string" &&
    !knownOsmStyles.has(input.baseMap.style)
  ) {
    warnings.push(
      "Unknown OSM style preserved: " + input.baseMap.style,
    );
  }
  const ids = new Set<string>();
  for (const layer of input.layers) {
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
      layer.kind === "labels" &&
      !validLabelPayload(layer.payload)
    ) {
      return {
        ok: false,
        error: "Label layer payload must contain rules only.",
      };
    }
  }
  return {
    ok: true,
    project: input as LayerProject,
    warnings,
  };
}

export function isSupportedLayer(layer: DesignLayer): boolean {
  return layer.kind === "labels";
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
