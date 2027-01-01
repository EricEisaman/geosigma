import { describe, expect, it } from "vitest";
import {
  datasetSourceSyncEnabled,
  parseProjectExportArtifact,
  presentationForRestoredDatasetLayer,
  previewDesignLayer,
  projectExportArtifact,
  sharedProjectRestoreFromParams,
  shareParamsForProject,
  validateLayerProject,
  visibleDesignLayers,
  type LayerProject,
} from "./layer-project";

const project: LayerProject = {
  schemaVersion: 2,
  id: "project-1",
  name: "Design",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  baseMap: { kind: "osm", style: "voyager" },
  layers: [
    {
      id: "notes-1",
      name: "Notes",
      kind: "notes-plugin",
      visible: true,
      opacity: 1,
      payload: { text: "Hello" },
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

  it("rejects legacy and newer schema versions", () => {
    expect(
      validateLayerProject({ ...project, schemaVersion: 1 }).ok,
    ).toBe(false);
    expect(
      validateLayerProject({ ...project, schemaVersion: 3 }).ok,
    ).toBe(false);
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

  it("drops legacy label layers and keeps basemap labels", () => {
    const legacyLayer = {
      id: "labels-1",
      name: "Labels",
      kind: "labels",
      visible: true,
      opacity: 1,
      payload: { rules: [] },
    };
    const legacyProject: LayerProject = {
      ...project,
      baseMap: { kind: "osm", style: "voyager-nolabels" },
      layers: [legacyLayer, ...project.layers],
    };
    const result = validateLayerProject(legacyProject);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings).toEqual([]);
      expect(result.project.baseMap.style).toBe("voyager");
      expect(
        result.project.layers.map((layer) => layer.id),
      ).toEqual(["notes-1", "future-1"]);
    }
    const params = shareParamsForProject(legacyProject);
    expect(params.get("layerCount")).toBe("2");
    expect(
      sharedProjectRestoreFromParams(params)?.project.layers.map(
        (layer) => layer.id,
      ),
    ).toEqual(["notes-1", "future-1"]);
  });

  it("resolves visible and preview layers", () => {
    expect(
      visibleDesignLayers(project).map((layer) => layer.id),
    ).toEqual(["notes-1"]);
    expect(previewDesignLayer(project, "future-1")?.id).toBe(
      "future-1",
    );
    expect(previewDesignLayer(project, null)).toBeNull();
  });

  it("roundtrips schema metadata as share params", () => {
    const params = shareParamsForProject(project);
    expect(params.get("schemaVersion")).toBe("2");
    expect(params.get("projectId")).toBe("project-1");
    expect(params.get("projectName")).toBe("Design");
    expect(params.get("baseMapStyle")).toBe("voyager");
    expect(params.get("layerCount")).toBe("2");
    expect(sharedProjectRestoreFromParams(params)).toEqual({
      project,
      datasetLayers: [],
    });
  });

  it("decodes dataset share layers as placeholders", () => {
    const presentation = {
      color: "#123abc",
      tooltipsEnabled: true,
      tooltipFields: ["name", "country"],
      clusteringEnabled: true,
      clusterMethod: "elbow" as const,
      automaticClusterCount: 2,
      clusterCountOverride: 3,
      clusterVisualScale: 1.5,
    };
    const datasetProject: LayerProject = {
      ...project,
      layers: [
        {
          id: "dataset-1",
          name: "Plants",
          kind: "dataset-catalog",
          visible: true,
          opacity: 0.8,
          payload: {
            source: {
              catalogEntryId: "plants",
              title: "Plants",
              provider: "Provider",
              exploration: {
                filters: [
                  {
                    field: "country",
                    operator: "exact",
                    value: "US",
                  },
                ],
                facetFields: ["country"],
                sort: null,
                pageCursor: "cursor",
              },
              representedRowCount: 3,
              totalRowCount: 10,
              fetchedAt: "2026-12-28T00:00:00.000Z",
            },
            fields: [
              "name",
              "country",
              "latitude",
              "longitude",
            ],
            points: [0, 1, 2].map((index) => ({
              longitude: index,
              latitude: index,
              row: {
                name: "Plant " + String(index),
                country: "US",
                latitude: index,
                longitude: index,
              },
            })),
            presentation,
          },
        },
      ],
    };
    const restored = sharedProjectRestoreFromParams(
      shareParamsForProject(datasetProject),
    );
    expect(restored?.datasetLayers).toEqual([
      {
        layerId: "dataset-1",
        pointCount: 3,
        presentation,
      },
    ]);
    expect(restored?.project.layers[0]?.payload).toMatchObject({
      points: [],
      presentation: {
        clusteringEnabled: false,
        automaticClusterCount: 1,
        clusterCountOverride: 1,
      },
    });

    const artifact = projectExportArtifact(datasetProject);
    expect(artifact).toMatchObject({
      format: "geosigma-project-metadata",
      formatVersion: 1,
      schemaVersion: 2,
      layers: [
        {
          id: "dataset-1",
          payload: { pointCount: 3 },
        },
      ],
    });
    const serialized = JSON.stringify(artifact);
    expect(serialized).not.toContain("Plant 0");
    expect(serialized).not.toContain('"points"');
    const parsed = parseProjectExportArtifact(artifact);
    expect(parsed?.ok).toBe(true);
    if (parsed?.ok) {
      expect(parsed.restore.datasetLayers).toEqual([
        {
          layerId: "dataset-1",
          pointCount: 3,
          presentation,
        },
      ]);
      expect(
        parsed.restore.project.layers[0]?.payload,
      ).toMatchObject({ points: [] });
    }
  });

  it("rejects unsupported project export versions", () => {
    expect(parseProjectExportArtifact(project)).toBeNull();
    expect(
      parseProjectExportArtifact({
        format: "geosigma-project-metadata",
        formatVersion: 2,
      }),
    ).toEqual({
      ok: false,
      error:
        "Project export format version is not supported.",
    });
    expect(
      parseProjectExportArtifact({
        format: "geosigma-project-metadata",
        formatVersion: 1,
        schemaVersion: 3,
      }),
    ).toEqual({
      ok: false,
      error:
        "Project export schema version is not supported.",
    });
  });

  it("validates, prunes, shares, and restores Sync", () => {
    const syncProject: LayerProject = {
      ...project,
      syncByCatalogEntryId: {
        plants: false,
        earthquakes: true,
        orphan: false,
      },
      layers: [
        {
          id: "dataset-1",
          name: "Plants",
          kind: "dataset-catalog",
          visible: true,
          opacity: 1,
          payload: {
            source: {
              catalogEntryId: "plants",
              title: "Plants",
              provider: "Provider",
              exploration: {
                filters: [],
                facetFields: [],
                sort: null,
                pageCursor: "cursor",
              },
              representedRowCount: 0,
              totalRowCount: 0,
              fetchedAt: "2026-12-28T00:00:00.000Z",
            },
            fields: ["name"],
            points: [],
            presentation: {
              color: "#123abc",
              tooltipsEnabled: true,
              tooltipFields: ["name"],
              clusteringEnabled: false,
              clusterMethod: "elbow",
              automaticClusterCount: 1,
              clusterCountOverride: 1,
              clusterVisualScale: 1,
            },
          },
        },
        {
          id: "dataset-2",
          name: "Earthquakes",
          kind: "dataset-catalog",
          visible: true,
          opacity: 1,
          payload: {
            source: {
              catalogEntryId: "earthquakes",
              title: "Earthquakes",
              provider: "Provider",
              exploration: {
                filters: [],
                facetFields: [],
                sort: null,
                pageCursor: "cursor",
              },
              representedRowCount: 0,
              totalRowCount: 0,
              fetchedAt: "2026-12-28T00:00:00.000Z",
            },
            fields: ["magnitude"],
            points: [],
            presentation: {
              color: "#123abc",
              tooltipsEnabled: true,
              tooltipFields: ["magnitude"],
              clusteringEnabled: false,
              clusterMethod: "elbow",
              automaticClusterCount: 1,
              clusterCountOverride: 1,
              clusterVisualScale: 1,
            },
          },
        },
      ],
    };
    const result = validateLayerProject(syncProject);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    expect(result.project.syncByCatalogEntryId).toEqual({
      plants: false,
      earthquakes: true,
    });
    expect(
      datasetSourceSyncEnabled(result.project, "plants"),
    ).toBe(false);
    expect(
      datasetSourceSyncEnabled(result.project, "missing"),
    ).toBe(true);
    const params = shareParamsForProject(result.project);
    expect(
      JSON.parse(params.get("syncByCatalogEntryId") ?? ""),
    ).toEqual({
      plants: false,
      earthquakes: true,
    });
    expect(
      sharedProjectRestoreFromParams(params)?.project
        .syncByCatalogEntryId,
    ).toEqual({
      plants: false,
      earthquakes: true,
    });
    expect(
      validateLayerProject({
        ...syncProject,
        syncByCatalogEntryId: { plants: "no" },
      }).ok,
    ).toBe(false);
    params.set("syncByCatalogEntryId", "{");
    expect(sharedProjectRestoreFromParams(params)).toBeNull();
  });

  it("adjusts restored dataset presentation", () => {
    const presentation = {
      color: "#123abc",
      tooltipsEnabled: true,
      tooltipFields: ["name", "country", "name"],
      clusteringEnabled: true,
      clusterMethod: "silhouette" as const,
      automaticClusterCount: 4,
      clusterCountOverride: 3,
      clusterVisualScale: 1.25,
    };
    expect(
      presentationForRestoredDatasetLayer(
        presentation,
        ["name", "latitude"],
        2,
      ),
    ).toEqual({
      ...presentation,
      tooltipFields: ["name", "country"],
      tooltipsEnabled: true,
      clusteringEnabled: true,
      automaticClusterCount: 2,
      clusterCountOverride: 2,
    });
    expect(
      presentationForRestoredDatasetLayer(
        presentation,
        ["name", "latitude"],
        0,
      ),
    ).toMatchObject({
      tooltipFields: ["name", "country"],
      tooltipsEnabled: true,
      clusteringEnabled: false,
      automaticClusterCount: 1,
      clusterCountOverride: 1,
    });
  });
});
