import { describe, expect, it } from "vitest";
import {
  previewDesignLayer,
  validateLayerProject,
  visibleDesignLayers,
  type LayerProject,
} from "./layer-project";

const project: LayerProject = {
  schemaVersion: 1,
  id: "project-1",
  name: "Design",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  baseMap: { kind: "osm", style: "voyager" },
  layers: [
    {
      id: "labels-1",
      name: "Labels",
      kind: "labels",
      visible: true,
      opacity: 1,
      payload: { rules: [] },
    },
    {
      id: "future-1",
      name: "Future",
      kind: "future-plugin",
      visible: false,
      opacity: 0.5,
      payload: { opaque: true },
    },
  ],
};

describe("layer project schema", () => {
  it("validates generalized layers and preserves unknown kinds", () => {
    const result = validateLayerProject(project);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.project.layers[1]?.kind).toBe(
        "future-plugin",
      );
      expect(result.project.layers[1]?.payload).toEqual({
        opaque: true,
      });
    }
  });

  it("rejects newer schema versions", () => {
    const result = validateLayerProject({
      ...project,
      schemaVersion: 2,
    });
    expect(result.ok).toBe(false);
  });

  it("warns and preserves unknown OSM style", () => {
    const result = validateLayerProject({
      ...project,
      baseMap: { kind: "osm", style: "future-style" },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings).toEqual([
        "Unknown OSM style preserved: future-style",
      ]);
      expect(result.project.baseMap.style).toBe("future-style");
    }
  });

  it("resolves visible and preview layers", () => {
    expect(
      visibleDesignLayers(project).map((layer) => layer.id),
    ).toEqual(["labels-1"]);
    expect(previewDesignLayer(project, "future-1")?.id).toBe(
      "future-1",
    );
    expect(previewDesignLayer(project, null)).toBeNull();
  });
});
