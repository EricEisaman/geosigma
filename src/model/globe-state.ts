export type EngineKind =
  | "webgpu"
  | "webgl2"
  | "unavailable";

export type BasemapKind =
  | "osm"
  | "natural-earth"
  | "loading"
  | "unavailable";

export type GlobeState = {
  readonly engine: EngineKind;
  readonly basemap: BasemapKind;
};

export const initialGlobeState: GlobeState = {
  engine: "unavailable",
  basemap: "loading",
};

export function withEngine(
  state: GlobeState,
  engine: EngineKind,
): GlobeState {
  return { ...state, engine };
}

export function withBasemap(
  state: GlobeState,
  basemap: BasemapKind,
): GlobeState {
  return { ...state, basemap };
}

export function globeStatus(
  state: GlobeState,
): string | null {
  if (state.engine === "unavailable") {
    return "Globe engine unavailable.";
  }
  if (state.basemap === "natural-earth") {
    return "Basemap fallback: Natural Earth.";
  }
  if (state.basemap === "unavailable") {
    return "Basemap unavailable.";
  }
  if (state.engine === "webgl2") {
    return "Engine fallback: WebGL2.";
  }
  if (state.basemap === "loading") {
    return "Loading basemap.";
  }
  return null;
}
