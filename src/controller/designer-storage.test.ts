import { describe, expect, it } from "vitest";
import type { LayerProject } from "../model/layer-project";
import {
  exportProjectJson,
  parseProjectJson,
  sortCatalogueMetadata,
} from "./designer-storage";

const project: LayerProject = {
  schemaVersion: 2,
  id: "project-1",
  name: "Design",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  baseMap: { kind: "osm", style: "voyager" },
  layers: [],
};

describe("designer storage helpers", () => {
  it("exports and parses one metadata artifact", () => {
    const text = exportProjectJson(project);
    expect(text.endsWith("\n")).toBe(true);
    expect(text.split("\n")).toHaveLength(2);
    expect(parseProjectJson(text)).toEqual({
      format: "geosigma-project-metadata",
      formatVersion: 1,
      schemaVersion: 2,
      id: "project-1",
      name: "Design",
      createdAt: "2026-12-28T00:00:00.000Z",
      updatedAt: "2026-12-28T00:00:00.000Z",
      baseMap: { kind: "osm", style: "voyager" },
      layers: [],
    });
  });

  it("sorts catalogue metadata newest first", () => {
    expect(
      sortCatalogueMetadata([
        {
          id: "old",
          name: "Old",
          updatedAt: "2026-12-27T00:00:00.000Z",
          schemaVersion: 1,
        },
        {
          id: "new",
          name: "New",
          updatedAt: "2026-12-28T00:00:00.000Z",
          schemaVersion: 1,
        },
      ]).map((item) => item.id),
    ).toEqual(["new", "old"]);
  });
});
