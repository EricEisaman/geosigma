import type {
  ClearanceLevel,
  DatasetPreview,
  LocalDataSummary,
  SnapshotMetadata,
} from "../model/dataset";
import type { DatasetExploration } from "../model/dataset-exploration";
import type {
  DataModel,
  DatasetExportLink,
} from "../model/data-state";
import type { LayerProject } from "../model/layer-project";

function joinErrors(
  errors: readonly string[],
): string {
  return errors.length > 0
    ? errors.join("\n")
    : "Data operation failed.";
}

function sortSnapshots(
  snapshots: readonly SnapshotMetadata[],
): readonly SnapshotMetadata[] {
  return [...snapshots].sort((a, b) => {
    const byDate = b.fetchedAt.localeCompare(a.fetchedAt);
    return byDate !== 0
      ? byDate
      : a.id.localeCompare(b.id);
  });
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function previewLoadStarted(
  model: DataModel,
  exploration: DatasetExploration,
): DataModel {
  if (
    model.status === "pinning" ||
    model.status === "clearing"
  ) {
    return model;
  }
  return {
    ...model,
    exploration,
    preview: null,
    exportLinks: [],
    status: "loading-preview",
    progressText: "Loading dataset preview.",
    error: null,
    notice: null,
  };
}

export function previewLoadProgressed(
  model: DataModel,
  progressText: string,
): DataModel {
  if (model.status !== "loading-preview") return model;
  return { ...model, progressText };
}

export function previewLoadSucceeded(
  model: DataModel,
  preview: DatasetPreview,
  exportLinks: readonly DatasetExportLink[],
): DataModel {
  return {
    ...model,
    exploration: preview.exploration,
    preview,
    exportLinks,
    status: "idle",
    progressText: null,
    error: null,
  };
}

export function previewLoadFailed(
  model: DataModel,
  errors: readonly string[],
): DataModel {
  return {
    ...model,
    preview: null,
    exportLinks: [],
    status: "idle",
    progressText: null,
    error: joinErrors(errors),
  };
}

export function catalogEntrySelected(
  model: DataModel,
  catalogEntryId: string,
  exploration: DatasetExploration,
): DataModel {
  if (
    model.status === "pinning" ||
    model.status === "clearing"
  ) {
    return model;
  }
  return {
    ...model,
    catalogEntryId,
    exploration,
    preview: null,
    exportLinks: [],
    status: "idle",
    progressText: null,
    error: null,
    notice: null,
    pendingClearance: null,
    affectedProjectNames: [],
  };
}

export function pinStarted(
  model: DataModel,
  progressText: string,
): DataModel {
  if (model.status !== "idle") return model;
  return {
    ...model,
    status: "pinning",
    progressText,
    error: null,
    notice: null,
  };
}

export function pinProgressed(
  model: DataModel,
  progressText: string,
): DataModel {
  if (model.status !== "pinning") return model;
  return { ...model, progressText };
}

export function pinSucceeded(
  model: DataModel,
  metadata: SnapshotMetadata,
): DataModel {
  const snapshots = sortSnapshots([
    metadata,
    ...model.snapshots.filter(
      (snapshot) => snapshot.id !== metadata.id,
    ),
  ]);
  return {
    ...model,
    snapshots,
    status: "idle",
    progressText: null,
    error: null,
    notice:
      "Pinned Snapshot with " +
      metadata.featureCount.toLocaleString("en-US") +
      " rows.",
  };
}

export function pinFailed(
  model: DataModel,
  errors: readonly string[],
): DataModel {
  return {
    ...model,
    status: "idle",
    progressText: null,
    error: joinErrors(errors),
  };
}

export function dataErrorShown(
  model: DataModel,
  errors: readonly string[],
): DataModel {
  return {
    ...model,
    error: joinErrors(errors),
    notice: null,
  };
}

export function dataNoticeShown(
  model: DataModel,
  notice: string,
): DataModel {
  return { ...model, error: null, notice };
}

export function snapshotsLoaded(
  model: DataModel,
  snapshots: readonly SnapshotMetadata[],
): DataModel {
  return {
    ...model,
    snapshots: sortSnapshots(snapshots),
  };
}

export function localDataSummaryLoaded(
  model: DataModel,
  localDataSummary: LocalDataSummary,
): DataModel {
  return { ...model, localDataSummary };
}

export function affectedProjectNamesForSnapshots(
  projects: readonly LayerProject[],
  snapshotIds: readonly string[],
): readonly string[] {
  const ids = new Set(snapshotIds);
  return projects
    .filter((project) =>
      project.layers.some((layer) => {
        if (!isRecord(layer.payload)) return false;
        const reference =
          layer.payload.snapshotReference;
        return (
          isRecord(reference) &&
          typeof reference.snapshotId === "string" &&
          ids.has(reference.snapshotId)
        );
      }),
    )
    .map((project) => project.name);
}

export function clearanceRequested(
  model: DataModel,
  level: ClearanceLevel,
  affectedProjectNames: readonly string[] = [],
): DataModel {
  if (model.status !== "idle") return model;
  return {
    ...model,
    pendingClearance: level,
    affectedProjectNames: [...affectedProjectNames],
    error: null,
    notice: null,
  };
}

export function clearanceCancelled(
  model: DataModel,
): DataModel {
  if (model.status === "clearing") return model;
  return {
    ...model,
    pendingClearance: null,
    affectedProjectNames: [],
  };
}

export function clearanceStarted(
  model: DataModel,
): DataModel {
  if (
    model.pendingClearance === null ||
    model.status !== "idle"
  ) {
    return model;
  }
  return {
    ...model,
    status: "clearing",
    progressText: "Clearing local data.",
    error: null,
    notice: null,
  };
}

export function clearanceFailed(
  model: DataModel,
  errors: readonly string[],
): DataModel {
  return {
    ...model,
    status: "idle",
    progressText: null,
    error: joinErrors(errors),
  };
}

const clearanceNotices: Record<ClearanceLevel, string> = {
  "preview-cache": "Preview cache cleared.",
  "fetched-data": "Fetched Snapshots cleared.",
  "designer-projects": "Designer projects cleared.",
  "all-local-data":
    "All local GeoSigma data cleared.",
};

export function clearanceSucceeded(
  model: DataModel,
  level: ClearanceLevel,
  localDataSummary: LocalDataSummary,
): DataModel {
  const clearsPreview =
    level === "preview-cache" ||
    level === "all-local-data";
  const clearsSnapshots =
    level === "fetched-data" ||
    level === "all-local-data";
  return {
    ...model,
    preview: clearsPreview ? null : model.preview,
    exportLinks: clearsPreview
      ? []
      : model.exportLinks,
    snapshots: clearsSnapshots ? [] : model.snapshots,
    localDataSummary,
    status: "idle",
    progressText: null,
    error: null,
    notice: clearanceNotices[level],
    pendingClearance: null,
    affectedProjectNames: [],
  };
}
