import { describe, expect, it } from "vitest";
import {
  globeStatus,
  initialGlobeState,
  withBasemap,
  withEngine,
} from "./globe-state";

describe("globe state", () => {
  it("starts unavailable with status", () => {
    expect(initialGlobeState.engine)
      .toBe("unavailable");
    expect(globeStatus(initialGlobeState))
      .toBe("Globe engine unavailable.");
  });

  it("reports webgl2 fallback", () => {
    const state = withEngine(
      initialGlobeState, "webgl2");
    expect(globeStatus(state))
      .toBe("Engine fallback: WebGL2.");
  });

  it("reports natural earth fallback", () => {
    let state = withEngine(
      initialGlobeState, "webgpu");
    state = withBasemap(state, "natural-earth");
    expect(globeStatus(state)).toBe(
      "Basemap fallback: Natural Earth.");
  });

  it("is silent on webgpu osm", () => {
    let state = withEngine(
      initialGlobeState, "webgpu");
    state = withBasemap(state, "osm");
    expect(globeStatus(state)).toBeNull();
  });
});
