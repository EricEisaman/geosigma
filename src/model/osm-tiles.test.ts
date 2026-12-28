import { describe, expect, it } from "vitest";
import {
  lonLatToTile,
  osmTileTemplate,
  patchZoomForCameraRadius,
  tilePatchesAround,
  tileBounds,
  tileKey,
  tileUrl,
  tilesAround,
  zoomForCameraRadius,
} from "./osm-tiles";

describe("osm tiles", () => {
  it("selects dynamic zoom by camera radius", () => {
    expect(zoomForCameraRadius(6)).toBe(2);
    expect(zoomForCameraRadius(3.2)).toBe(3);
    expect(zoomForCameraRadius(2.2)).toBe(4);
  });

  it("selects tile patches around a center", () => {
    expect(patchZoomForCameraRadius(2.8)).toBe(6);
    expect(patchZoomForCameraRadius(1.8)).toBe(8);
    const patches = tilePatchesAround(0, 0, 3, 1);
    expect(patches).toHaveLength(9);
    expect(
      patches.map((patch) => patch.key).sort(),
    ).toEqual([
      "3/3/3",
      "3/3/4",
      "3/3/5",
      "3/4/3",
      "3/4/4",
      "3/4/5",
      "3/5/3",
      "3/5/4",
      "3/5/5",
    ]);
    expect(patches[0]?.key).toBe("3/3/3");
    expect(patches[0]?.west).toBeLessThan(0);
  });

  it("addresses tiles deterministically", () => {
    expect(lonLatToTile(0, 0, 1)).toEqual({
      z: 1,
      x: 1,
      y: 1,
    });
    expect(lonLatToTile(-81, 28, 5).x).toBe(8);
    expect(osmTileTemplate("a b")).toContain(
      "voyager/{z}/{x}/{y}.png?key=a%20b",
    );
    expect(tileKey({ z: 5, x: 8, y: 13 })).toBe("5/8/13");
    expect(tileUrl({ z: 5, x: 8, y: 13 })).toBe(
      "https://basemaps.cartocdn.com/rastertiles/" +
        "voyager/5/8/13.png",
    );
  });

  it("bounds the zoom zero tile to the world", () => {
    const bounds = tileBounds({ z: 0, x: 0, y: 0 });
    expect(bounds.west).toBe(-180);
    expect(bounds.east).toBe(180);
    expect(bounds.north).toBeCloseTo(85.0511, 3);
    expect(bounds.south).toBeCloseTo(-85.0511, 3);
  });

  it("returns unique sorted tiles around a center", () => {
    const tiles = tilesAround(-180, 0, 1, 1);
    const keys = tiles.map(tileKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual([
      "1/0/0",
      "1/1/0",
      "1/0/1",
      "1/1/1",
    ]);
  });
});
