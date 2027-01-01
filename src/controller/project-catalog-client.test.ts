import { describe, expect, it } from "vitest";
import {
  fetchProjectCatalogIndex,
  fetchProjectCatalogRestore,
  type ProjectCatalogFetch,
} from "./project-catalog-client";
import {
  parseProjectCatalogIndex,
  type ProjectCatalogEntry,
} from "../model/project-catalog";

const indexUrl =
  "https://example.test/geosigma/index.json";
const artifact = {
  format: "geosigma-project-metadata",
  formatVersion: 1,
  schemaVersion: 2,
  id: "project-1",
  name: "Big Power",
  createdAt: "2027-01-01T15:23:58.109Z",
  updatedAt: "2027-01-01T15:23:58.109Z",
  baseMap: { kind: "osm" },
  layers: [],
};
const artifactText = JSON.stringify(artifact);
const artifactBytes =
  new TextEncoder().encode(artifactText).length;

function indexText(
  bytes = artifactBytes,
  schemaVersion = 2,
  path = "big-power.json",
): string {
  return JSON.stringify({
    format: "geosigma-project-index",
    formatVersion: 1,
    title: "GeoSigma Projects",
    description: "Published projects.",
    projects: [
      {
        id: "big-power",
        path,
        description: "Published project.",
        tags: ["energy"],
        project: {
          id: "project-1",
          name: "Big Power",
          createdAt: artifact.createdAt,
          updatedAt: artifact.updatedAt,
        },
        artifact: {
          format: artifact.format,
          formatVersion: 1,
          schemaVersion,
          bytes,
          sha256: "a".repeat(64),
        },
        summary: {
          layerCount: 0,
          datasetLayerCount: 0,
          totalPointCount: 0,
          layerNames: [],
        },
      },
    ],
  });
}

function catalogEntry(
  bytes = artifactBytes,
  schemaVersion = 2,
  path = "big-power.json",
): ProjectCatalogEntry {
  const result = parseProjectCatalogIndex(
    JSON.parse(
      indexText(bytes, schemaVersion, path),
    ) as unknown,
  );
  if (!result.ok) throw new Error(result.error);
  const entry = result.index.projects[0];
  if (entry === undefined) {
    throw new Error("Missing catalog entry.");
  }
  return entry;
}

function textFetch(
  text: string,
  urls: string[],
  status = 200,
): ProjectCatalogFetch {
  return async (url) => {
    urls.push(url);
    return {
      ok: status >= 200 && status < 300,
      status,
      arrayBuffer: async () =>
        new TextEncoder().encode(text)
          .buffer as ArrayBuffer,
    };
  };
}

describe("project catalog client", () => {
  it("fetches only the index to list projects", async () => {
    const urls: string[] = [];
    const result = await fetchProjectCatalogIndex({
      fetch: textFetch(indexText(), urls),
      indexUrl,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.projects).toHaveLength(1);
    expect(urls).toEqual([indexUrl]);
  });

  it("reports index HTTP failures", async () => {
    const urls: string[] = [];
    const result = await fetchProjectCatalogIndex({
      fetch: textFetch("missing", urls, 404),
      indexUrl,
    });
    expect(result).toEqual({
      ok: false,
      error:
        "Project catalog index request failed " +
        "with HTTP 404.",
    });
  });

  it("fetches and verifies an artifact", async () => {
    const urls: string[] = [];
    const entry = catalogEntry(
      artifactBytes,
      2,
      "nested/big-power.json",
    );
    const result = await fetchProjectCatalogRestore(
      entry,
      {
        fetch: textFetch(artifactText, urls),
        indexUrl,
        sha256: async () => "a".repeat(64),
      },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.project.name).toBe("Big Power");
    expect(result.value.datasetLayers).toEqual([]);
    expect(urls).toEqual([
      "https://example.test/geosigma/" +
        "nested/big-power.json",
    ]);
  });

  it("rejects checksum and size mismatches", async () => {
    const urls: string[] = [];
    const checksum = await fetchProjectCatalogRestore(
      catalogEntry(),
      {
        fetch: textFetch(artifactText, urls),
        indexUrl,
        sha256: async () => "b".repeat(64),
      },
    );
    expect(checksum.ok).toBe(false);
    if (!checksum.ok) {
      expect(checksum.error).toContain("checksum");
    }
    const size = await fetchProjectCatalogRestore(
      catalogEntry(artifactBytes + 1),
      {
        fetch: textFetch(artifactText, urls),
        indexUrl,
        sha256: async () => "a".repeat(64),
      },
    );
    expect(size.ok).toBe(false);
    if (!size.ok) {
      expect(size.error).toContain("size");
    }
  });

  it("does not fetch unavailable artifacts", async () => {
    const urls: string[] = [];
    const result = await fetchProjectCatalogRestore(
      catalogEntry(artifactBytes, 99),
      {
        fetch: textFetch(artifactText, urls),
        indexUrl,
        sha256: async () => "a".repeat(64),
      },
    );
    expect(result.ok).toBe(false);
    expect(urls).toEqual([]);
  });
});
