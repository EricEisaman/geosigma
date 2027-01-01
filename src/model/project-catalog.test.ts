import { describe, expect, it } from "vitest";
import {
  checkProjectCatalogArtifact,
  parseProjectCatalogIndex,
  projectCatalogEntryUrl,
} from "./project-catalog";

function entry(
  id = "big-power",
  projectId = "project-1",
  name = "Big Power",
) {
  return {
    id,
    path: id + ".json",
    description: "Published project.",
    tags: ["energy", "energy"],
    project: {
      id: projectId,
      name,
      createdAt: "2027-01-01T15:23:58.109Z",
      updatedAt: "2027-01-01T15:23:58.109Z",
    },
    artifact: {
      format: "geosigma-project-metadata",
      formatVersion: 1,
      schemaVersion: 2,
      bytes: 8233,
      sha256: "A".repeat(64),
    },
    summary: {
      layerCount: 8,
      datasetLayerCount: 8,
      totalPointCount: 24099,
      layerNames: ["U.S. Power Plants"],
    },
  };
}

function index(projects: unknown[]) {
  return {
    format: "geosigma-project-index",
    formatVersion: 1,
    title: "GeoSigma Projects",
    description: "Published projects.",
    projects,
  };
}

describe("project catalog model", () => {
  it("parses entries and allows duplicate names", () => {
    const result = parseProjectCatalogIndex(
      index([
        entry(),
        entry("big-power-copy", "project-2"),
      ]),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.index.projects).toHaveLength(2);
    expect(
      result.index.projects.map(
        (item) => item.project.name,
      ),
    ).toEqual(["Big Power", "Big Power"]);
    expect(result.index.projects[0]?.available).toBe(
      true,
    );
    expect(
      result.index.projects[0]?.artifact.sha256,
    ).toBe("a".repeat(64));
    expect(result.index.projects[0]?.tags).toEqual([
      "energy",
    ]);
    expect(result.index.skippedCount).toBe(0);
  });

  it("skips invalid and duplicate identities", () => {
    const traversal = entry("traversal", "project-9");
    traversal.path = "../secret.json";
    const result = parseProjectCatalogIndex(
      index([
        entry(),
        entry(),
        entry("other-entry", "project-1"),
        traversal,
        { id: "broken" },
      ]),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.index.projects).toHaveLength(1);
    expect(result.index.skippedCount).toBe(4);
  });

  it("marks unsupported artifacts unavailable", () => {
    const unsupported = entry();
    unsupported.artifact.schemaVersion = 99;
    const result = parseProjectCatalogIndex(
      index([unsupported]),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.index.projects[0]?.available).toBe(
      false,
    );
    expect(
      result.index.projects[0]?.unavailableReason,
    ).toContain("schema version");
  });

  it("rejects unsupported index formats", () => {
    expect(
      parseProjectCatalogIndex({
        format: "other",
        formatVersion: 1,
        projects: [],
      }).ok,
    ).toBe(false);
    expect(
      parseProjectCatalogIndex({
        format: "geosigma-project-index",
        formatVersion: 2,
        projects: [],
      }).ok,
    ).toBe(false);
  });

  it("resolves artifact paths against the index", () => {
    const nested = entry();
    nested.path = "nested/big-power.json";
    const result = parseProjectCatalogIndex(
      index([nested]),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const parsed = result.index.projects[0];
    expect(parsed).toBeDefined();
    if (parsed === undefined) return;
    expect(
      projectCatalogEntryUrl(
        parsed,
        "https://example.test/geosigma/index.json",
      ),
    ).toBe(
      "https://example.test/geosigma/" +
        "nested/big-power.json",
    );
  });

  it("checks artifact identity and integrity", () => {
    const result = parseProjectCatalogIndex(
      index([entry()]),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const parsed = result.index.projects[0];
    expect(parsed).toBeDefined();
    if (parsed === undefined) return;
    const artifact = {
      format: "geosigma-project-metadata",
      formatVersion: 1,
      schemaVersion: 2,
      id: "project-1",
    };
    expect(
      checkProjectCatalogArtifact(
        parsed,
        artifact,
        8233,
        "a".repeat(64),
      ),
    ).toEqual({ ok: true });
    expect(
      checkProjectCatalogArtifact(
        parsed,
        artifact,
        1,
        "a".repeat(64),
      ).ok,
    ).toBe(false);
    expect(
      checkProjectCatalogArtifact(
        parsed,
        artifact,
        8233,
        "b".repeat(64),
      ).ok,
    ).toBe(false);
    expect(
      checkProjectCatalogArtifact(
        parsed,
        { ...artifact, id: "project-2" },
        8233,
        "a".repeat(64),
      ).ok,
    ).toBe(false);
  });
});
