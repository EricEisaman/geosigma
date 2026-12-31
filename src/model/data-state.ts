import type {
  ClearanceLevel,
  DatasetPreview,
  LocalDataSummary,
  SnapshotMetadata,
} from "./dataset";
import {
  emptyDatasetExploration,
  type DatasetExploration,
} from "./dataset-exploration";

export type DatasetExportLink = {
  readonly label: string;
  readonly url: string;
};

export type DataStatus =
  | "idle"
  | "loading-preview"
  | "pinning"
  | "clearing";

export type DataModel = {
  readonly catalogEntryId: string;
  readonly exploration: DatasetExploration;
  readonly preview: DatasetPreview | null;
  readonly exportLinks: readonly DatasetExportLink[];
  readonly snapshots: readonly SnapshotMetadata[];
  readonly localDataSummary: LocalDataSummary | null;
  readonly status: DataStatus;
  readonly progressText: string | null;
  readonly error: string | null;
  readonly notice: string | null;
  readonly pendingClearance: ClearanceLevel | null;
  readonly affectedProjectNames: readonly string[];
};

function cloneExploration(
  exploration: DatasetExploration,
): DatasetExploration {
  return {
    filters: exploration.filters.map((filter) => ({
      ...filter,
    })),
    facetFields: [...exploration.facetFields],
    sort:
      exploration.sort === null
        ? null
        : { ...exploration.sort },
    pageCursor: exploration.pageCursor,
  };
}

export function initialDataModel(
  catalogEntryId: string,
  exploration: DatasetExploration =
    emptyDatasetExploration,
): DataModel {
  return {
    catalogEntryId,
    exploration: cloneExploration(exploration),
    preview: null,
    exportLinks: [],
    snapshots: [],
    localDataSummary: null,
    status: "idle",
    progressText: null,
    error: null,
    notice: null,
    pendingClearance: null,
    affectedProjectNames: [],
  };
}
