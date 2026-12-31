import { describe, expect, it } from "vitest";
import {
  addDatasetLayer,
  catalogueLoaded,
  createProject,
  deleteLayer,
  discardDraft,
  draftPersistFailed,
  draftPersisted,
  importProject,
  initialDesignerModel,
  redo,
  renameLayer,
  requestActivateProject,
  requestSaveDraft,
  selectLayer,
  setDatasetLayerColor,
  setDatasetLayerTooltipsEnabled,
  setLayerOpacity,
  setLayerVisible,
  setPreviewMode,
  storageInfoLoaded,
  undo,
} from "./designer-controller";
import { emptyDatasetExploration } from "../model/dataset-exploration";
import {
  defaultDatasetLayerPresentation,
  type DatasetLayerPayload,
} from "../model/layer-project";

const now = "2026-12-28T00:00:00.000Z";

function created() {
  return createProject(initialDesignerModel(), {
    id: "project-1",
    name: "Design",
    now,
  }).model;
}

const datasetPayload: DatasetLayerPayload = {
  source: {
    catalogEntryId: "power-plants",
    title: "Power plants",
    provider: "Test",
    exploration: emptyDatasetExploration,
    representedRowCount: 0,
    totalRowCount: 0,
    fetchedAt: now,
  },
  fields: ["name"],
  points: [],
  presentation: defaultDatasetLayerPresentation(["name"]),
};

function createdWithLayer() {
  const added = addDatasetLayer(
    created(),
    "dataset-1",
    "Power plants",
    datasetPayload,
  ).model;
  return draftPersisted(
    requestSaveDraft(added, now).model,
  ).model;
}

describe("designer controller", () => {
  it("creates a project with no layers", () => {
    const model = created();
    expect(model.activeProject?.baseMap).toEqual({
      kind: "osm",
      style: "voyager",
    });
    expect(model.activeProject?.layers).toEqual([]);
    expect(model.selectedLayerId).toBeNull();
    expect(model.catalogue[0]?.id).toBe("project-1");
  });

  it("edits draft by structural sharing", () => {
    let model = createdWithLayer();
    model = addDatasetLayer(
      model,
      "dataset-2",
      "More",
      datasetPayload,
    ).model;
    const active = model.activeProject;
    const draftBefore = model.draftProject;
    model = renameLayer(model, "dataset-1", "Plants").model;
    expect(model.activeProject).toBe(active);
    expect(model.draftProject?.baseMap).toBe(
      draftBefore?.baseMap,
    );
    expect(model.draftProject?.layers[1]).toBe(
      draftBefore?.layers[1],
    );
    expect(model.draftProject?.layers[0]?.payload).toBe(
      draftBefore?.layers[0]?.payload,
    );
    expect(model.draftProject?.layers[0]?.name).toBe(
      "Plants",
    );
  });

  it("coalesces rename edits by event key", () => {
    let model = createdWithLayer();
    model = renameLayer(model, "dataset-1", "C").model;
    model = renameLayer(model, "dataset-1", "Plants").model;
    expect(model.historyPast).toHaveLength(1);
    model = undo(model).model;
    expect(model.draftProject?.layers[0]?.name).toBe(
      "Power plants",
    );
    model = redo(model).model;
    expect(model.draftProject?.layers[0]?.name).toBe(
      "Plants",
    );
  });
  it("keeps settings independent across dataset layers", () => {
    let model = createdWithLayer();
    const secondPayload: DatasetLayerPayload = {
      ...datasetPayload,
      source: {
        ...datasetPayload.source,
        catalogEntryId: "earthquakes",
        title: "Earthquakes",
        provider: "Other",
        representedRowCount: 3,
        totalRowCount: 3,
      },
      fields: ["magnitude"],
      points: [0, 1, 2].map((index) => ({
        longitude: index,
        latitude: index,
        row: { magnitude: index + 4 },
      })),
      presentation: {
        ...defaultDatasetLayerPresentation(["magnitude"]),
        color: "#00d4ff",
        clusteringEnabled: true,
        clusterMethod: "elbow",
        clusterCountOverride: 2,
        clusterVisualScale: 1.5,
      },
    };
    model = addDatasetLayer(
      model,
      "dataset-2",
      "Earthquakes",
      secondPayload,
    ).model;
    expect(model.selectedLayerId).toBe("dataset-2");
    model = selectLayer(model, "dataset-1").model;
    model = setDatasetLayerColor(
      model,
      "dataset-1",
      "#123abc",
    ).model;
    model = setDatasetLayerTooltipsEnabled(
      model,
      "dataset-1",
      true,
    ).model;
    model = setLayerVisible(model, "dataset-1", false).model;
    model = setLayerOpacity(model, "dataset-1", 0.4).model;
    const layers = model.draftProject?.layers ?? [];
    const first = layers.find((layer) => layer.id === "dataset-1");
    const second = layers.find((layer) => layer.id === "dataset-2");
    expect(model.selectedLayerId).toBe("dataset-1");
    expect(first).toMatchObject({ visible: false, opacity: 0.4 });
    expect(first?.payload).toMatchObject({
      source: { catalogEntryId: "power-plants" },
      presentation: {
        color: "#123abc",
        tooltipsEnabled: true,
        clusteringEnabled: false,
      },
    });
    expect(second).toMatchObject({ visible: true, opacity: 1 });
    expect(second?.payload).toMatchObject({
      source: {
        catalogEntryId: "earthquakes",
        provider: "Other",
      },
      fields: ["magnitude"],
      presentation: {
        color: "#00d4ff",
        tooltipsEnabled: false,
        clusteringEnabled: true,
        clusterMethod: "elbow",
        clusterCountOverride: 2,
        clusterVisualScale: 1.5,
      },
    });
  });

  it("blocks activation with draft and exits preview on delete", () => {
    let model = createdWithLayer();
    model = setPreviewMode(model, true).model;
    expect(model.previewMode).toBe(true);
    model = renameLayer(model, "dataset-1", "Plants").model;
    const blocked = requestActivateProject(
      model,
      "project-2",
    );
    expect(blocked.model.prompt).toBe("save-or-discard");
    expect(blocked.effects).toEqual([]);
    model = deleteLayer(model, "dataset-1").model;
    expect(model.selectedLayerId).toBeNull();
    expect(model.previewMode).toBe(false);
    expect(model.draftProject?.layers).toEqual([]);
  });

  it("persists before save swap and keeps draft on failure", () => {
    let model = createdWithLayer();
    model = renameLayer(model, "dataset-1", "Plants").model;
    const requested = requestSaveDraft(model, now);
    expect(requested.effects[0]?.type).toBe("store-project");
    expect(requested.model.activeProject?.layers[0]?.name).toBe(
      "Power plants",
    );
    const failed = draftPersistFailed(
      requested.model,
      "quota",
    ).model;
    expect(failed.draftProject?.layers[0]?.name).toBe(
      "Plants",
    );
    expect(failed.activeProject?.layers[0]?.name).toBe(
      "Power plants",
    );
    const saved = draftPersisted(requested.model).model;
    expect(saved.activeProject?.layers[0]?.name).toBe(
      "Plants",
    );
    expect(saved.draftProject).toBeNull();
    expect(saved.historyPast).toEqual([]);
  });

  it("discards draft by dropping the branch", () => {
    let model = createdWithLayer();
    model = renameLayer(model, "dataset-1", "Plants").model;
    model = discardDraft(model).model;
    expect(model.draftProject).toBeNull();
    expect(model.activeProject?.layers[0]?.name).toBe(
      "Power plants",
    );
  });

  it("loads catalogue metadata without project payloads", () => {
    const model = catalogueLoaded(initialDesignerModel(), [
      {
        id: "old",
        name: "Old",
        updatedAt: "2026-12-27T00:00:00.000Z",
        schemaVersion: 2,
      },
      {
        id: "new",
        name: "New",
        updatedAt: now,
        schemaVersion: 2,
        sourceProjectId: "old",
      },
    ]).model;
    expect(model.catalogue.map((item) => item.id)).toEqual([
      "new",
      "old",
    ]);
    expect(model.activeProject).toBeNull();
    expect(model.storageStatus).toBe("ready");
  });

  it("records quota and eviction status in Model", () => {
    const model = storageInfoLoaded(initialDesignerModel(), {
      persisted: false,
      usage: 1024,
      quota: 1048576,
      status: "ready",
    }).model;
    expect(model.storagePersisted).toBe(false);
    expect(model.storageUsage).toBe(1024);
    expect(model.storageQuota).toBe(1048576);
  });

  it("imports as copy with catalogue source link", () => {
    const model = created();
    const imported = importProject(
      model,
      model.activeProject,
      "project-copy",
      now,
    );
    expect(imported.effects[0]?.type).toBe("store-project");
    expect(
      imported.model.catalogue.find(
        (item) => item.id === "project-copy",
      )?.sourceProjectId,
    ).toBe("project-1");
    expect(imported.model.activeProject?.id).toBe("project-1");
  });
});
