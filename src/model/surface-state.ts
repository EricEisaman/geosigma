import { Fsm } from "./fsm";

export type GlobeSurface = "globe" | "designer";

export type SurfaceState =
  | "globe"
  | "designer"
  | "globe-fullscreen"
  | "designer-fullscreen"
  | "data-fullscreen-globe"
  | "data-fullscreen-designer"
  | "page-fullscreen-globe"
  | "page-fullscreen-designer";

export type SurfaceEvent =
  | "pointer-globe"
  | "pointer-designer"
  | "hash-globe"
  | "hash-designer"
  | "enter-globe-fullscreen"
  | "enter-designer-fullscreen"
  | "enter-data-fullscreen"
  | "enter-page-fullscreen"
  | "exit-fullscreen-globe"
  | "exit-fullscreen-designer";

export function initialSurfaceState(
  hash: string,
): SurfaceState {
  return hash === "#design" ? "designer" : "globe";
}

export function surfaceOf(
  state: SurfaceState,
): GlobeSurface {
  switch (state) {
    case "designer":
    case "designer-fullscreen":
    case "data-fullscreen-designer":
    case "page-fullscreen-designer":
      return "designer";
    case "globe":
    case "globe-fullscreen":
    case "data-fullscreen-globe":
    case "page-fullscreen-globe":
      return "globe";
  }
}

export function createSurfaceFsm(
  hash: string,
): Fsm<SurfaceState, SurfaceEvent> {
  return new Fsm<SurfaceState, SurfaceEvent>(
    initialSurfaceState(hash),
    [
      { from: "globe", event: "pointer-designer", to: "designer" },
      { from: "globe", event: "hash-designer", to: "designer" },
      { from: "globe", event: "enter-globe-fullscreen", to: "globe-fullscreen" },
      { from: "globe", event: "enter-designer-fullscreen", to: "designer-fullscreen" },
      { from: "globe", event: "enter-data-fullscreen", to: "data-fullscreen-globe" },
      { from: "globe", event: "enter-page-fullscreen", to: "page-fullscreen-globe" },
      { from: "designer", event: "pointer-globe", to: "globe" },
      { from: "designer", event: "hash-globe", to: "globe" },
      { from: "designer", event: "enter-globe-fullscreen", to: "globe-fullscreen" },
      { from: "designer", event: "enter-designer-fullscreen", to: "designer-fullscreen" },
      { from: "designer", event: "enter-data-fullscreen", to: "data-fullscreen-designer" },
      { from: "designer", event: "enter-page-fullscreen", to: "page-fullscreen-designer" },
      { from: "page-fullscreen-globe", event: "pointer-designer", to: "page-fullscreen-designer" },
      { from: "page-fullscreen-globe", event: "hash-designer", to: "page-fullscreen-designer" },
      { from: "page-fullscreen-globe", event: "enter-globe-fullscreen", to: "globe-fullscreen" },
      { from: "page-fullscreen-globe", event: "enter-designer-fullscreen", to: "designer-fullscreen" },
      { from: "page-fullscreen-globe", event: "enter-data-fullscreen", to: "data-fullscreen-globe" },
      { from: "page-fullscreen-globe", event: "exit-fullscreen-globe", to: "globe" },
      { from: "page-fullscreen-globe", event: "exit-fullscreen-designer", to: "designer" },
      { from: "page-fullscreen-designer", event: "pointer-globe", to: "page-fullscreen-globe" },
      { from: "page-fullscreen-designer", event: "hash-globe", to: "page-fullscreen-globe" },
      { from: "page-fullscreen-designer", event: "enter-globe-fullscreen", to: "globe-fullscreen" },
      { from: "page-fullscreen-designer", event: "enter-designer-fullscreen", to: "designer-fullscreen" },
      { from: "page-fullscreen-designer", event: "enter-data-fullscreen", to: "data-fullscreen-designer" },
      { from: "page-fullscreen-designer", event: "exit-fullscreen-globe", to: "globe" },
      { from: "page-fullscreen-designer", event: "exit-fullscreen-designer", to: "designer" },
      { from: "globe-fullscreen", event: "exit-fullscreen-globe", to: "globe" },
      { from: "globe-fullscreen", event: "exit-fullscreen-designer", to: "designer" },
      { from: "designer-fullscreen", event: "exit-fullscreen-globe", to: "globe" },
      { from: "designer-fullscreen", event: "exit-fullscreen-designer", to: "designer" },
      { from: "data-fullscreen-globe", event: "exit-fullscreen-globe", to: "globe" },
      { from: "data-fullscreen-globe", event: "exit-fullscreen-designer", to: "designer" },
      { from: "data-fullscreen-designer", event: "exit-fullscreen-globe", to: "globe" },
      { from: "data-fullscreen-designer", event: "exit-fullscreen-designer", to: "designer" },
    ],
  );
}
