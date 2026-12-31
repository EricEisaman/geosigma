import { describe, expect, it } from "vitest";
import { globalPowerPlantsCatalogEntry } from "../model/data-catalog";
import type {
  DatasetPreview,
  LocalDataSummary,
  SnapshotMetadata,
} from "../model/dataset";
import { emptyDatasetExploration } from "../model/dataset-exploration";
import {
  initialDataModel,
  type DataModel,
} from "../model/data-state";
import type { LayerProject } from "../model/layer-project";
import {
  affectedProjectNamesForSnapshots,
  catalogEntrySelected,
  clearanceCancelled,
  clearanceFailed,
  clearanceRequested,
  clearanceStarted,
  clearanceSucceeded,
  dataErrorShown,
  dataNoticeShown,
  pinProgressed,
  pinStarted,
  pinSucceeded,
  previewLoadFailed,
  previewLoadProgressed,
  previewLoadStarted,
  previewLoadSucceeded,
  snapshotsLoaded,
} from "./data-controller";

const entry = globalPowerPlantsCatalogEntry;

const preview: DatasetPreview = {
  catalogEntryId: entry.catalogEntryId,
  manifestRevision: entry.manifestRevision,
  fetchedAt: "2026-12-30T18:00:00Z",
  totalRowCount: 33643,
  filteredRowCount: 2,
  fetchedBytes: 1234,
  exploration: emptyDatasetExploration,
  facets: [],
  rows: [],
  samplePoints: [],
  extent: null,
  nextPageCursor: null,
  fullPinBlocker: null,
  filteredPinBlocker: null,
};

const exportLinks = [
  {
    label: "Open in Datasette",
    url: "https://example.com/table",
  },
  {
    label: "CSV all matching",
    url: "https://example.com/table.csv",
  },
  {
    label: "JSON current page",
    url: "https://example.com/table.json",
  },
];

const summary: LocalDataSummary = {
  previewCacheItems: 0,
  previewCacheBytes: 0,
  snapshotCount: 0,
  snapshotBytes: 0,
  designerProjectCount: 0,
  designerDraftCount: 0,
  catalogueMetadataCount: 0,
  designerBytes: 0,
};

function metadata(
  id: string,
  fetchedAt: string,
): SnapshotMetadata {
  return {
    id,
    catalogEntryId: entry.catalogEntryId,
    manifestRevision: entry.manifestRevision,
    title: entry.title,
    category: entry.category,
    format: entry.format,
    geometryKind: entry.geometryKind,
    featureCount: 2,
    extent: {
      minLongitude: -71,
      minLatitude: 43,
      maxLongitude: -70,
      maxLatitude: 44,
    },
    fetchedAt,
    fetchedBytes: 100,
    storedBytes: 120,
    contentHash: "hash-" + id,
    licenseSpdxId: null,
    attribution: entry.attribution,
  };
}

function readyModel(): DataModel {
  const loaded = previewLoadSucceeded(
    previewLoadStarted(
      initialDataModel(entry.catalogEntryId),
      emptyDatasetExploration,
    ),
    preview,
    exportLinks,
  );
  return snapshotsLoaded(loaded, [
    metadata("snapshot-1", "2026-12-30T18:00:00Z"),
  ]);
}

describe("data controller", () => {
  it("clears stale preview on load and keeps error explicit", () => {
    const loading = previewLoadStarted(
      readyModel(),
      emptyDatasetExploration,
    );
    expect(loading.status).toBe("loading-preview");
    expect(loading.preview).toBeNull();
    expect(loading.exportLinks).toEqual([]);
    expect(loading.snapshots).toHaveLength(1);

    const failed = previewLoadFailed(loading, [
      "Datasette returned HTTP 503.",
    ]);
    expect(failed.status).toBe("idle");
    expect(failed.preview).toBeNull();
    expect(failed.error).toContain("HTTP 503");
  });

  it("selects catalog entry and clears stale state", () => {
    const requested = clearanceRequested(
      {
        ...readyModel(),
        progressText: "Old progress.",
        error: "Old error.",
        notice: "Old notice.",
      },
      "fetched-data",
      ["Plant map"],
    );
    const exploration = {
      ...emptyDatasetExploration,
      facetFields: ["type"],
    };
    const selected = catalogEntrySelected(
      requested,
      "ourairports/airports",
      exploration,
    );
    expect(selected.catalogEntryId).toBe(
      "ourairports/airports",
    );
    expect(selected.exploration).toBe(exploration);
    expect(selected.preview).toBeNull();
    expect(selected.exportLinks).toEqual([]);
    expect(selected.status).toBe("idle");
    expect(selected.progressText).toBeNull();
    expect(selected.error).toBeNull();
    expect(selected.notice).toBeNull();
    expect(selected.pendingClearance).toBeNull();
    expect(selected.affectedProjectNames).toEqual([]);
    expect(selected.snapshots).toHaveLength(1);

    const pinning = pinStarted(readyModel(), "Pinning.");
    expect(
      catalogEntrySelected(
        pinning,
        "ourairports/airports",
        exploration,
      ),
    ).toBe(pinning);

    const clearing = clearanceStarted(
      clearanceRequested(readyModel(), "fetched-data", []),
    );
    expect(
      catalogEntrySelected(
        clearing,
        "ourairports/airports",
        exploration,
      ),
    ).toBe(clearing);
  });

  it("keeps preview and status for progress, error, and notice", () => {
    const loading = previewLoadStarted(
      initialDataModel(entry.catalogEntryId),
      emptyDatasetExploration,
    );
    expect(
      previewLoadProgressed(loading, "Fetched points.")
        .progressText,
    ).toBe("Fetched points.");
    expect(
      previewLoadProgressed(readyModel(), "Stale."),
    ).toEqual(readyModel());

    const withError = dataErrorShown(readyModel(), [
      "Storage summary failed.",
    ]);
    expect(withError.status).toBe("idle");
    expect(withError.preview).not.toBeNull();
    expect(withError.error).toContain("Storage summary");

    const withNotice = dataNoticeShown(
      withError,
      "Exploration link copied.",
    );
    expect(withNotice.error).toBeNull();
    expect(withNotice.notice).toContain("copied");
  });

  it("does not start a pin while preview is loading", () => {
    const loading = previewLoadStarted(
      initialDataModel(entry.catalogEntryId),
      emptyDatasetExploration,
    );
    expect(pinStarted(loading, "Pinning.")).toBe(
      loading,
    );
  });

  it("sorts and replaces pinned Snapshots", () => {
    const pinning = pinProgressed(
      pinStarted(readyModel(), "Pinning."),
      "Fetched 2 rows.",
    );
    const pinned = pinSucceeded(
      pinning,
      metadata("snapshot-1", "2026-12-30T19:00:00Z"),
    );
    expect(pinned.status).toBe("idle");
    expect(pinned.progressText).toBeNull();
    expect(pinned.snapshots).toHaveLength(1);
    expect(pinned.snapshots[0]?.fetchedAt).toBe(
      "2026-12-30T19:00:00Z",
    );
    expect(pinned.notice).toContain("2 rows");
  });

  it("keeps pending clearance after failure until cancel", () => {
    const requested = clearanceRequested(
      readyModel(),
      "fetched-data",
      ["Plant map"],
    );
    const clearing = clearanceStarted(requested);
    expect(clearing.status).toBe("clearing");
    expect(clearanceCancelled(clearing)).toBe(
      clearing,
    );

    const failed = clearanceFailed(clearing, [
      "IndexedDB delete failed.",
    ]);
    expect(failed.pendingClearance).toBe(
      "fetched-data",
    );
    expect(failed.affectedProjectNames).toEqual([
      "Plant map",
    ]);
    expect(
      clearanceCancelled(failed).pendingClearance,
    ).toBeNull();
  });

  it("applies each clearance level to Data state", () => {
    const previewCleared = clearanceSucceeded(
      readyModel(),
      "preview-cache",
      summary,
    );
    expect(previewCleared.preview).toBeNull();
    expect(previewCleared.snapshots).toHaveLength(1);

    const fetchedCleared = clearanceSucceeded(
      readyModel(),
      "fetched-data",
      summary,
    );
    expect(fetchedCleared.preview).not.toBeNull();
    expect(fetchedCleared.snapshots).toEqual([]);

    const designerCleared = clearanceSucceeded(
      readyModel(),
      "designer-projects",
      summary,
    );
    expect(designerCleared.preview).not.toBeNull();
    expect(designerCleared.snapshots).toHaveLength(1);

    const allCleared = clearanceSucceeded(
      readyModel(),
      "all-local-data",
      summary,
    );
    expect(allCleared.preview).toBeNull();
    expect(allCleared.exportLinks).toEqual([]);
    expect(allCleared.snapshots).toEqual([]);
    expect(allCleared.localDataSummary).toBe(summary);
  });

  it("finds projects with exact Snapshot references", () => {
    const project: LayerProject = {
      schemaVersion: 2,
      id: "project-1",
      name: "Plant map",
      createdAt: "2026-12-30T18:00:00Z",
      updatedAt: "2026-12-30T18:00:00Z",
      baseMap: { kind: "natural-earth" },
      layers: [
        {
          id: "layer-1",
          name: "Plants",
          kind: "snapshot-points",
          visible: true,
          opacity: 1,
          payload: {
            snapshotReference: {
              snapshotId: "snapshot-1",
              contentHash: "hash-snapshot-1",
              catalogEntryId: entry.catalogEntryId,
            },
          },
        },
      ],
    };
    expect(
      affectedProjectNamesForSnapshots(
        [project],
        ["snapshot-1"],
      ),
    ).toEqual(["Plant map"]);
    expect(
      affectedProjectNamesForSnapshots(
        [project],
        ["snapshot-2"],
      ),
    ).toEqual([]);
  });
});
