import { describe, expect, it } from "vitest";
import {
  addDatasetLayer,
  adjustDatasetLayerClusterCount,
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
  setDatasetLayerClusterMethod,
  setDatasetLayerClusterVisualScale,
  setDatasetLayerClusteringEnabled,
  setDatasetLayerColor,
  setDatasetLayerSyncEnabled,
  setDatasetLayerTooltipField,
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
  effectiveClusterCount,
  isDatasetLayer,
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

function datasetPresentation(
  model: ReturnType<typeof initialDesignerModel>,
  layerId: string,
) {
  const layer = model.draftProject?.layers.find(
    (item) => item.id === layerId,
  );
  if (layer === undefined || !isDatasetLayer(layer)) {
    throw new Error("Expected dataset layer " + layerId);
  }
  return layer.payload.presentation;
}

function syncPayload(
  catalogEntryId: string,
  fields: readonly string[],
  tooltipFields: readonly string[],
  clusterVisualScale: number,
): DatasetLayerPayload {
  return {
    ...datasetPayload,
    source: {
      ...datasetPayload.source,
      catalogEntryId,
      title: catalogEntryId,
    },
    fields,
    presentation: {
      ...defaultDatasetLayerPresentation(fields),
      tooltipFields,
      clusterVisualScale,
    },
  };
}

function togglePayload(
  catalogEntryId: string,
  tooltipsEnabled: boolean,
  clusteringEnabled: boolean,
): DatasetLayerPayload {
  const payload = syncPayload(
    catalogEntryId,
    ["name"],
    ["name"],
    1,
  );
  return {
    ...payload,
    source: {
      ...payload.source,
      representedRowCount: 1,
      totalRowCount: 1,
    },
    points: [
      { longitude: 0, latitude: 0, row: { name: "A" } },
    ],
    presentation: {
      ...payload.presentation,
      tooltipsEnabled,
      clusteringEnabled,
      automaticClusterCount: 1,
      clusterCountOverride: null,
    },
  };
}

function powerPlantPayload(
  country: string,
  pointCount: number,
): DatasetLayerPayload {
  const fields = ["name", "country", "capacity_mw"];
  return {
    source: {
      catalogEntryId: "datasette/global-power-plants",
      title: "Global Power Plant Database",
      provider: "World Resources Institute",
      exploration: emptyDatasetExploration,
      representedRowCount: pointCount,
      totalRowCount: pointCount,
      fetchedAt: now,
    },
    fields,
    points: Array.from({ length: pointCount }, (_, index) => ({
      longitude: index,
      latitude: index / 10,
      row: {
        name: country + " plant " + String(index),
        country,
        capacity_mw: 100 + index,
      },
    })),
    presentation: defaultDatasetLayerPresentation(fields),
  };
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
    model = setDatasetLayerTooltipsEnabled(
      model,
      "dataset-2",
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
        tooltipsEnabled: true,
        clusteringEnabled: true,
        clusterMethod: "elbow",
        clusterCountOverride: 2,
        clusterVisualScale: 1.5,
      },
    });
  });

  it("syncs fields and scale by exact dataset source", () => {
    let model = addDatasetLayer(
      created(),
      "dataset-1",
      "Power plants",
      syncPayload(
        "power-plants",
        ["name", "capacity_mw", "country"],
        ["name"],
        1,
      ),
    ).model;
    model = addDatasetLayer(
      model,
      "dataset-2",
      "More power plants",
      syncPayload(
        "power-plants",
        ["name", "capacity_mw"],
        ["capacity_mw"],
        2,
      ),
    ).model;
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipFields: ["name"],
      clusterVisualScale: 1,
    });
    model = addDatasetLayer(
      model,
      "dataset-3",
      "Earthquakes",
      syncPayload(
        "earthquakes",
        ["magnitude", "depth"],
        ["magnitude"],
        1.5,
      ),
    ).model;
    model = setDatasetLayerTooltipField(
      model,
      "dataset-1",
      "capacity_mw",
      true,
    ).model;
    model = setDatasetLayerClusterVisualScale(
      model,
      "dataset-2",
      2.25,
    ).model;
    model = setDatasetLayerColor(
      model,
      "dataset-1",
      "#123abc",
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipFields: ["name", "capacity_mw"],
      clusterVisualScale: 2.25,
      color: "#123abc",
    });
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipFields: ["name", "capacity_mw"],
      clusterVisualScale: 2.25,
      color: "#ff2e8c",
    });
    expect(datasetPresentation(model, "dataset-3")).toMatchObject({
      tooltipFields: ["magnitude"],
      clusterVisualScale: 1.5,
      color: "#ff2e8c",
    });
    model = setDatasetLayerSyncEnabled(
      model,
      "dataset-2",
      false,
    ).model;
    model = setDatasetLayerTooltipField(
      model,
      "dataset-1",
      "country",
      true,
    ).model;
    model = setDatasetLayerClusterVisualScale(
      model,
      "dataset-1",
      3,
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipFields: ["name", "capacity_mw", "country"],
      clusterVisualScale: 3,
    });
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipFields: ["name", "capacity_mw"],
      clusterVisualScale: 2.25,
    });
    model = setDatasetLayerSyncEnabled(
      model,
      "dataset-2",
      true,
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipFields: ["name", "capacity_mw"],
      clusterVisualScale: 2.25,
    });
  });

  it("inherits Sync state and preserves missing fields", () => {
    let model = addDatasetLayer(
      created(),
      "dataset-1",
      "Power plants",
      syncPayload(
        "power-plants",
        ["name", "capacity_mw", "country"],
        ["name", "country"],
        1.4,
      ),
    ).model;
    model = setDatasetLayerSyncEnabled(
      model,
      "dataset-1",
      false,
    ).model;
    model = addDatasetLayer(
      model,
      "dataset-2",
      "More power plants",
      syncPayload(
        "power-plants",
        ["name", "capacity_mw"],
        ["capacity_mw"],
        2,
      ),
    ).model;
    expect(model.draftProject?.syncByCatalogEntryId).toEqual({
      "power-plants": false,
    });
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipFields: ["capacity_mw"],
      clusterVisualScale: 2,
    });
    model = setDatasetLayerTooltipField(
      model,
      "dataset-2",
      "capacity_mw",
      false,
    ).model;
    model = setDatasetLayerTooltipField(
      model,
      "dataset-2",
      "name",
      true,
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipFields: ["name", "country"],
      clusterVisualScale: 1.4,
    });
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipFields: ["name"],
      clusterVisualScale: 2,
    });
    model = setDatasetLayerSyncEnabled(
      model,
      "dataset-1",
      true,
    ).model;
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipFields: ["name", "country"],
      clusterVisualScale: 1.4,
    });
    model = addDatasetLayer(
      model,
      "dataset-3",
      "Third power plants",
      syncPayload(
        "power-plants",
        ["name"],
        [],
        3,
      ),
    ).model;
    expect(datasetPresentation(model, "dataset-3")).toMatchObject({
      tooltipFields: ["name", "country"],
      clusterVisualScale: 1.4,
    });
    model = deleteLayer(model, "dataset-1").model;
    model = deleteLayer(model, "dataset-2").model;
    model = deleteLayer(model, "dataset-3").model;
    expect(
      model.draftProject?.syncByCatalogEntryId,
    ).toBeUndefined();
    model = addDatasetLayer(
      model,
      "dataset-4",
      "Power plants again",
      syncPayload(
        "power-plants",
        ["name", "capacity_mw"],
        ["capacity_mw"],
        2,
      ),
    ).model;
    model = addDatasetLayer(
      model,
      "dataset-5",
      "More power plants again",
      syncPayload(
        "power-plants",
        ["name", "capacity_mw"],
        ["name"],
        3,
      ),
    ).model;
    expect(datasetPresentation(model, "dataset-5")).toMatchObject({
      tooltipFields: ["capacity_mw"],
      clusterVisualScale: 2,
    });
  });

  it("syncs tooltip and clustering toggles by source", () => {
    let model = addDatasetLayer(
      created(),
      "dataset-1",
      "Power plants",
      togglePayload("power-plants", true, false),
    ).model;
    model = addDatasetLayer(
      model,
      "dataset-2",
      "More power plants",
      togglePayload("power-plants", false, true),
    ).model;
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipsEnabled: true,
      clusteringEnabled: false,
    });
    model = addDatasetLayer(
      model,
      "dataset-3",
      "Earthquakes",
      togglePayload("earthquakes", true, false),
    ).model;
    model = setDatasetLayerTooltipsEnabled(
      model,
      "dataset-1",
      false,
    ).model;
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipsEnabled: false,
      clusteringEnabled: false,
    });
    expect(datasetPresentation(model, "dataset-3")).toMatchObject({
      tooltipsEnabled: true,
      clusteringEnabled: false,
    });
    model = setDatasetLayerClusteringEnabled(
      model,
      "dataset-2",
      true,
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipsEnabled: false,
      clusteringEnabled: true,
    });
    expect(datasetPresentation(model, "dataset-3")).toMatchObject({
      tooltipsEnabled: true,
      clusteringEnabled: false,
    });
    model = setDatasetLayerSyncEnabled(
      model,
      "dataset-2",
      false,
    ).model;
    model = setDatasetLayerTooltipsEnabled(
      model,
      "dataset-1",
      true,
    ).model;
    model = setDatasetLayerClusteringEnabled(
      model,
      "dataset-1",
      false,
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipsEnabled: true,
      clusteringEnabled: false,
    });
    expect(datasetPresentation(model, "dataset-2")).toMatchObject({
      tooltipsEnabled: false,
      clusteringEnabled: true,
    });
    model = setDatasetLayerSyncEnabled(
      model,
      "dataset-2",
      true,
    ).model;
    expect(datasetPresentation(model, "dataset-1")).toMatchObject({
      tooltipsEnabled: false,
      clusteringEnabled: true,
    });
    model = addDatasetLayer(
      model,
      "dataset-4",
      "Third power plants",
      togglePayload("power-plants", true, false),
    ).model;
    expect(datasetPresentation(model, "dataset-4")).toMatchObject({
      tooltipsEnabled: false,
      clusteringEnabled: true,
    });
  });

  it("syncs Presentation except color by source", () => {
    let model = addDatasetLayer(
      created(),
      "us-power-plants",
      "U.S. Power Plants",
      powerPlantPayload("USA", 8),
    ).model;
    model = addDatasetLayer(
      model,
      "chinese-power-plants",
      "Chinese Power Plants",
      powerPlantPayload("CHN", 6),
    ).model;
    model = setDatasetLayerSyncEnabled(
      model,
      "chinese-power-plants",
      false,
    ).model;
    model = setDatasetLayerColor(
      model,
      "us-power-plants",
      "#7c3aed",
    ).model;
    model = setDatasetLayerTooltipsEnabled(
      model,
      "chinese-power-plants",
      true,
    ).model;
    model = setDatasetLayerClusteringEnabled(
      model,
      "chinese-power-plants",
      true,
    ).model;
    expect(
      datasetPresentation(model, "us-power-plants"),
    ).toMatchObject({
      color: "#7c3aed",
      tooltipsEnabled: false,
      clusteringEnabled: false,
      automaticClusterCount: null,
    });
    expect(
      effectiveClusterCount(
        datasetPresentation(model, "chinese-power-plants"),
      ),
    ).not.toBeNull();
    model = setDatasetLayerSyncEnabled(
      model,
      "chinese-power-plants",
      true,
    ).model;
    expect({
      ...datasetPresentation(model, "us-power-plants"),
      color: datasetPresentation(
        model,
        "chinese-power-plants",
      ).color,
    }).toEqual(
      datasetPresentation(model, "chinese-power-plants"),
    );
    expect(
      datasetPresentation(model, "us-power-plants").color,
    ).toBe("#7c3aed");
    expect(
      effectiveClusterCount(
        datasetPresentation(model, "us-power-plants"),
      ),
    ).not.toBeNull();
    model = setDatasetLayerColor(
      model,
      "chinese-power-plants",
      "#00d4ff",
    ).model;
    model = setDatasetLayerClusterMethod(
      model,
      "chinese-power-plants",
      "elbow",
    ).model;
    expect({
      ...datasetPresentation(model, "us-power-plants"),
      color: datasetPresentation(
        model,
        "chinese-power-plants",
      ).color,
    }).toEqual(
      datasetPresentation(model, "chinese-power-plants"),
    );
    expect(
      datasetPresentation(model, "us-power-plants").color,
    ).toBe("#7c3aed");
    model = adjustDatasetLayerClusterCount(
      model,
      "chinese-power-plants",
      1,
    ).model;
    expect({
      ...datasetPresentation(model, "us-power-plants"),
      color: datasetPresentation(
        model,
        "chinese-power-plants",
      ).color,
    }).toEqual(
      datasetPresentation(model, "chinese-power-plants"),
    );
    expect(
      datasetPresentation(model, "us-power-plants").color,
    ).toBe("#7c3aed");
    model = setDatasetLayerTooltipField(
      model,
      "chinese-power-plants",
      "capacity_mw",
      false,
    ).model;
    model = setDatasetLayerClusterVisualScale(
      model,
      "chinese-power-plants",
      2.5,
    ).model;
    expect({
      ...datasetPresentation(model, "us-power-plants"),
      color: datasetPresentation(
        model,
        "chinese-power-plants",
      ).color,
    }).toEqual(
      datasetPresentation(model, "chinese-power-plants"),
    );
    expect(
      datasetPresentation(model, "us-power-plants").color,
    ).toBe("#7c3aed");
    model = addDatasetLayer(
      model,
      "more-power-plants",
      "More Power Plants",
      powerPlantPayload("CAN", 3),
    ).model;
    const inherited = datasetPresentation(
      model,
      "more-power-plants",
    );
    expect(inherited).toMatchObject({
      color: "#ff2e8c",
      tooltipsEnabled: true,
      clusteringEnabled: true,
      clusterMethod: "elbow",
      clusterVisualScale: 2.5,
      tooltipFields: ["name", "country"],
    });
    expect(effectiveClusterCount(inherited)).not.toBeNull();
    expect(
      effectiveClusterCount(inherited),
    ).toBeLessThanOrEqual(3);
  });

  it("keeps tooltips enabled when clustering is enabled", () => {
    const payload: DatasetLayerPayload = {
      ...datasetPayload,
      source: {
        ...datasetPayload.source,
        representedRowCount: 3,
        totalRowCount: 3,
      },
      points: [0, 1, 2].map((index) => ({
        longitude: index,
        latitude: index,
        row: { name: "Plant " + String(index) },
      })),
      presentation: {
        ...defaultDatasetLayerPresentation(["name"]),
        tooltipsEnabled: true,
      },
    };
    let model = addDatasetLayer(
      created(),
      "dataset-1",
      "Power plants",
      payload,
    ).model;
    model = setDatasetLayerClusteringEnabled(
      model,
      "dataset-1",
      true,
    ).model;
    const layer = model.draftProject?.layers[0];
    expect(layer).toBeDefined();
    if (layer === undefined || !isDatasetLayer(layer)) {
      throw new Error("Expected a dataset layer");
    }
    expect(layer.payload.presentation).toMatchObject({
      tooltipsEnabled: true,
      clusteringEnabled: true,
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
