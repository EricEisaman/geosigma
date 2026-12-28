import { describe, expect, it } from "vitest";
import {
  ensureBasemapLayer,
  registerPlugin,
  upsertLayer,
} from "./plugin-layer";
import type { LayerInstance } from "./plugin-layer";

const osm: LayerInstance = {
  id: "basemap",
  pluginId: "osm-tiles",
  kind: "basemap",
  renderer: "osm-tiles",
  sourceId: "openstreetmap",
  visible: true,
  opacity: 1,
  order: 0,
};

const naturalEarth: LayerInstance = {
  ...osm,
  pluginId: "natural-earth",
  renderer: "natural-earth-vector",
  sourceId: "natural-earth",
};

const labels: LayerInstance = {
  id: "labels",
  pluginId: "label-design",
  kind: "labels",
  renderer: "html-texture-labels",
  sourceId: "label-catalogue",
  visible: true,
  opacity: 1,
  order: 10,
};

describe("plugin layers", () => {
  it("registers plugins idempotently", () => {
    const plugin = {
      id: "osm-tiles",
      name: "OSM Tiles",
      kind: "basemap" as const,
      renderer: "osm-tiles",
    };
    const once = registerPlugin({}, plugin);
    expect(registerPlugin(once, plugin)).toEqual(once);
  });

  it("upserts layers idempotently", () => {
    const once = upsertLayer([], labels);
    expect(upsertLayer(once, labels)).toEqual(once);
  });

  it("keeps one basemap across OSM and fallback", () => {
    const withOsm = ensureBasemapLayer([labels], osm);
    const withFallback = ensureBasemapLayer(
      withOsm,
      naturalEarth,
    );
    expect(
      withFallback.filter(
        (layer) => layer.kind === "basemap",
      ),
    ).toEqual([naturalEarth]);
    expect(withFallback).toContainEqual(labels);
    expect(
      ensureBasemapLayer(withFallback, naturalEarth),
    ).toEqual(withFallback);
  });
});
