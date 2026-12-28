import { describe, expect, it } from "vitest";
import {
  addLabelLayer,
  addLabelRule,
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
  setPreviewMode,
  storageInfoLoaded,
  toggleLabelRule,
  undo,
} from "./designer-controller";

const now = "2026-12-28T00:00:00.000Z";

function created() {
  return createProject(initialDesignerModel(), {
    id: "project-1",
    name: "Design",
    layerId: "labels-1",
    now,
  }).model;
}

describe("designer controller", () => {
  it("creates a project with one selected label layer", () => {
    const model = created();
    expect(model.activeProject?.baseMap).toEqual({
      kind: "osm",
      style: "voyager",
    });
    expect(model.activeProject?.layers).toHaveLength(1);
    expect(model.selectedLayerId).toBe("labels-1");
    expect(model.catalogue[0]?.id).toBe("project-1");
  });

  it("edits draft by structural sharing", () => {
    let model = created();
    model = addLabelLayer(model, "labels-2", "More").model;
    const active = model.activeProject;
    const draftBefore = model.draftProject;
    model = renameLayer(model, "labels-1", "Capitals").model;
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
      "Capitals",
    );
  });

  it("coalesces rename edits by event key", () => {
    let model = created();
    model = renameLayer(model, "labels-1", "C").model;
    model = renameLayer(model, "labels-1", "Capitals").model;
    expect(model.historyPast).toHaveLength(1);
    model = undo(model).model;
    expect(model.draftProject?.layers[0]?.name).toBe(
      "Label layer",
    );
    model = redo(model).model;
    expect(model.draftProject?.layers[0]?.name).toBe(
      "Capitals",
    );
  });

  it("toggles individual label rule in draft", () => {
    let model = created();
    model = toggleLabelRule(
      model,
      "labels-1",
      "country:fra",
      "rule-1",
    ).model;
    expect(
      (
        model.draftProject?.layers[0]?.payload as {
          rules: unknown[];
        }
      ).rules,
    ).toHaveLength(1);
    model = toggleLabelRule(
      model,
      "labels-1",
      "country:fra",
      "rule-2",
    ).model;
    expect(
      (
        model.draftProject?.layers[0]?.payload as {
          rules: unknown[];
        }
      ).rules,
    ).toHaveLength(0);
  });

  it("blocks activation with draft and exits preview on delete", () => {
    let model = created();
    model = setPreviewMode(model, true).model;
    expect(model.previewMode).toBe(true);
    model = addLabelRule(model, "labels-1", {
      id: "hide-places",
      action: "hide",
      selector: { kind: "category", category: "place" },
    }).model;
    const blocked = requestActivateProject(
      model,
      "project-2",
    );
    expect(blocked.model.prompt).toBe("save-or-discard");
    expect(blocked.effects).toEqual([]);
    model = deleteLayer(model, "labels-1").model;
    expect(model.selectedLayerId).toBeNull();
    expect(model.previewMode).toBe(false);
    expect(model.draftProject?.layers).toEqual([]);
  });

  it("persists before save swap and keeps draft on failure", () => {
    let model = created();
    model = renameLayer(model, "labels-1", "Capitals").model;
    const requested = requestSaveDraft(model, now);
    expect(requested.effects[0]?.type).toBe("store-project");
    expect(requested.model.activeProject?.layers[0]?.name).toBe(
      "Label layer",
    );
    const failed = draftPersistFailed(
      requested.model,
      "quota",
    ).model;
    expect(failed.draftProject?.layers[0]?.name).toBe(
      "Capitals",
    );
    expect(failed.activeProject?.layers[0]?.name).toBe(
      "Label layer",
    );
    const saved = draftPersisted(requested.model).model;
    expect(saved.activeProject?.layers[0]?.name).toBe(
      "Capitals",
    );
    expect(saved.draftProject).toBeNull();
    expect(saved.historyPast).toEqual([]);
  });

  it("discards draft by dropping the branch", () => {
    let model = created();
    model = renameLayer(model, "labels-1", "Capitals").model;
    model = discardDraft(model).model;
    expect(model.draftProject).toBeNull();
    expect(model.activeProject?.layers[0]?.name).toBe(
      "Label layer",
    );
  });

  it("loads catalogue metadata without project payloads", () => {
    const model = catalogueLoaded(initialDesignerModel(), [
      {
        id: "old",
        name: "Old",
        updatedAt: "2026-12-27T00:00:00.000Z",
        schemaVersion: 1,
      },
      {
        id: "new",
        name: "New",
        updatedAt: now,
        schemaVersion: 1,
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
