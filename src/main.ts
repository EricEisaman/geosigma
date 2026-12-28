import { Fsm } from "./model/fsm";
import {
  createSurfaceFsm,
  surfaceOf,
} from "./model/surface-state";
import {
  globeStatus,
  initialGlobeState,
  withEngine,
  withBasemap,
} from "./model/globe-state";
import type { GlobeState } from
  "./model/globe-state";
import { decodeNaturalEarth } from
  "./model/natural-earth";
import {
  OSM_ATTRIBUTION,
  osmTileTemplate,
  patchZoomForCameraRadius,
  tilePatchesAround,
  tileUrl,
  zoomForCameraRadius,
} from "./model/osm-tiles";
import {
  renderShell,
  updateGlobeAttribution,
  updateGlobeStatus,
  updateShellState,
} from "./view/shell-view";
import { createGlobe } from "./view/globe-view";
import type { GlobeHandle } from
  "./view/globe-view";
import {
  addLabelLayer,
  addLabelRule,
  catalogueLoaded,
  createProject,
  clearCoalesce,
  deleteLayer,
  discardDraft,
  exportActiveProject,
  importProject,
  initialDesignerModel,
  moveLayer,
  projectLoaded,
  projectStoreFailed,
  projectStored,
  redo,
  removeLabelRule,
  renameLayer,
  requestActivateProject,
  requestSaveDraft,
  selectLayer,
  setBaseMap,
  setDesignerError,
  setLayerOpacity,
  setLayerVisible,
  setPreviewMode,
  storageInfoLoaded,
  undo,
  type DesignerEffect,
  type DesignerResult,
} from "./controller/designer-controller";
import {
  executeStoreEffect,
  exportProjectJson,
  loadCatalogue,
  loadProject,
  parseProjectJson,
  readStorageInfo,
} from "./controller/designer-storage";
import type { LabelLayerPayload } from
  "./model/label-design";
import type {
  DesignerModel,
} from "./model/layer-project";
import { renderDesigner } from "./view/designer-view";
import type {
  DesignerLayerItem,
  DesignerViewModel,
} from "./view/designer-view";
import "./view/shell.css";
import "./view/designer.css";

type ShellState = "booting" | "ready" | "failed";
type ShellEvent = "ready" | "failed";

const fsm = new Fsm<ShellState, ShellEvent>(
  "booting",
  [
    { from: "booting", event: "ready", to: "ready" },
    { from: "booting", event: "failed", to: "failed" },
  ],
);

const surfaceFsm = createSurfaceFsm(
  window.location.hash,
);

let globeState: GlobeState = initialGlobeState;
let globe: GlobeHandle | null = null;
const designerCanvas =
  document.createElement("canvas");
designerCanvas.id = "designer-render";
designerCanvas.className = "designer-render";

function render(): void {
  const app = document.getElementById("app");
  if (app === null) return;
  app.innerHTML = renderShell({
    state: fsm.state,
    status: globeStatus(globeState),
  });
}

function toggleFullscreen(
  target: HTMLElement,
): void {
  if (document.fullscreenElement === target) {
    void document.exitFullscreen();
  } else {
    void target.requestFullscreen();
  }
}

function wireButton(
  action: string,
  target: () => HTMLElement | null,
): void {
  const selector =
    "[data-action=" + action + "]";
  const button = document.querySelector(selector);
  if (button === null) return;
  button.addEventListener("click", () => {
    const el = target();
    if (el !== null) toggleFullscreen(el);
  });
}

function applySurfaceState(): void {
  const state = surfaceFsm.state;
  globe?.setSurface(surfaceOf(state));
  globe?.resize();
  document
    .querySelector(
      "[data-action=toggle-page-fullscreen]")
    ?.setAttribute(
      "aria-pressed",
      String(state.startsWith("page-fullscreen")),
    );
  document
    .querySelector(
      "[data-action=toggle-canvas-fullscreen]")
    ?.setAttribute(
      "aria-pressed",
      String(state === "globe-fullscreen"),
    );
  document
    .querySelector(
      "[data-action=toggle-designer-fullscreen]")
    ?.setAttribute(
      "aria-pressed",
      String(state === "designer-fullscreen"),
    );
}

function syncFullscreen(): void {
  const el = document.fullscreenElement;
  if (el === document.getElementById("globe-canvas")) {
    surfaceFsm.send("enter-globe-fullscreen");
  } else if (
    el === document.getElementById("designer-app")
  ) {
    surfaceFsm.send("enter-designer-fullscreen");
  } else if (el === document.documentElement) {
    surfaceFsm.send("enter-page-fullscreen");
  } else {
    surfaceFsm.send(
      designerSurfaceActive()
        ? "exit-fullscreen-designer"
        : "exit-fullscreen-globe",
    );
  }
  applySurfaceState();
}

function wireFullscreen(): void {
  wireButton("toggle-page-fullscreen",
    () => document.documentElement);
  wireButton("toggle-canvas-fullscreen",
    () => document.getElementById(
      "globe-canvas"));
  document.addEventListener(
    "fullscreenchange", syncFullscreen);
  window.addEventListener("resize", () => {
    if (globe !== null) globe.resize();
  });
}

async function loadNaturalEarth(): Promise<void> {
  if (globe === null) return;
  const target = globe;
  try {
    const url =
      import.meta.env.BASE_URL +
      "basemap/natural-earth.topojson";
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(
        "Natural Earth request failed: " +
          String(response.status),
      );
    }
    const topology: unknown =
      await response.json();
    const basemap =
      decodeNaturalEarth({ topology });
    target.setBasemap({
      land: basemap.land,
      borders: basemap.borders,
      countries: basemap.countries,
      places: basemap.places,
    });
    globeState = withBasemap(
      globeState, "natural-earth");
    updateGlobeAttribution("Natural Earth");
  } catch {
    globeState = withBasemap(
      globeState, "unavailable");
    updateGlobeAttribution(null);
  }
  updateGlobeStatus(
    globeStatus(globeState));
}



let osmZoom = 0;
let osmLoadingZoom = 0;

async function loadOsmTiles(
  zoom: number,
): Promise<boolean> {
  if (globe === null) return false;
  if (zoom === osmZoom || zoom === osmLoadingZoom) {
    return osmZoom !== 0;
  }
  const target = globe;
  const size = 2 ** zoom;
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      tileUrl(
        { z: zoom, x, y },
        osmTileTemplate(
          import.meta.env.VITE_CARTO_BASEMAP_KEY,
        ),
      ),
    ),
  );
  osmLoadingZoom = zoom;
  const loaded = await target.setOsmBasemap(rows);
  osmLoadingZoom = 0;
  if (!loaded) return osmZoom !== 0;
  osmZoom = zoom;
  globeState = withBasemap(globeState, "osm");
  updateGlobeStatus(null);
  updateGlobeAttribution(OSM_ATTRIBUTION);
  return true;
}

let patchSignature = "";

function loadTilePatches(
  lon: number,
  lat: number,
  radius: number,
): void {
  if (globe === null) return;
  if (radius > 3.0) {
    if (patchSignature !== "") {
      globe.setOsmTilePatches([]);
      patchSignature = "";
    }
    return;
  }
  const zoom = patchZoomForCameraRadius(radius);
  const template = osmTileTemplate(
    import.meta.env.VITE_CARTO_BASEMAP_KEY,
  );
  const patches = tilePatchesAround(
    lon,
    lat,
    zoom,
    2,
  ).map((patch) => ({
    ...patch,
    url: tileUrl(patch, template),
  }));
  const signature = patches
    .map((patch) => patch.key)
    .join(",");
  if (signature === patchSignature) return;
  patchSignature = signature;
  globe.setOsmTilePatches(patches);
}

async function loadBasemap(): Promise<void> {
  if (await loadOsmTiles(3)) return;
  await loadNaturalEarth();
}

async function startGlobe(): Promise<void> {
  const canvas = document.getElementById(
    "globe-render");
  if (!(canvas instanceof HTMLCanvasElement)) {
    fsm.send("failed");
    updateGlobeStatus(
      globeStatus(globeState));
    return;
  }
  try {
    globe = await createGlobe({
      globe: canvas,
      designer: designerCanvas,
      surface: surfaceOf(surfaceFsm.state),
    });
    globe.onCameraView((view) => {
      void loadOsmTiles(
        zoomForCameraRadius(view.radius),
      );
      loadTilePatches(view.lon, view.lat, view.radius);
    });
    globeState = withEngine(
      globeState, globe.engineKind);
    fsm.send("ready");
    updateGlobeStatus(
      globeStatus(globeState));
    syncFullscreen();
      await loadBasemap();
  } catch (error) {
    console.error("createGlobe failed", error);
    globe = null;
    globeState = withEngine(
      globeState, "unavailable");
    fsm.send("failed");
    updateGlobeStatus(
      "Globe engine unavailable: " +
        (error instanceof Error
          ? error.message
          : String(error)),
    );
  }
}


let designerModel: DesignerModel =
  initialDesignerModel();

function designerProject() {
  return (
    designerModel.draftProject ??
    designerModel.activeProject
  );
}

function ruleText(rule: {
  readonly selector: {
    readonly kind: string;
    readonly id?: string;
    readonly category?: string;
    readonly text?: string;
    readonly priority?: number;
  };
}): string {
  const selector = rule.selector;
  switch (selector.kind) {
    case "label":
      return "label " + String(selector.id);
    case "category":
      return "category " + String(selector.category);
    case "nameIncludes":
      return "name includes " + String(selector.text);
    case "priorityAtMost":
      return "priority at most " + String(selector.priority);
    default:
      return selector.kind;
  }
}

function designerViewModel(): DesignerViewModel {
  const project = designerProject();
  const layers: DesignerLayerItem[] =
    project?.layers.map((layer) => {
      const payload =
        layer.kind === "labels"
          ? (layer.payload as LabelLayerPayload)
          : null;
      return {
        id: layer.id,
        name: layer.name,
        kind: layer.kind,
        visible: layer.visible,
        opacity: layer.opacity,
        selected:
          layer.id === designerModel.selectedLayerId,
        supported: layer.kind === "labels",
        rules:
          payload?.rules.map((rule) => ({
            id: rule.id,
            action: rule.action,
            text: ruleText(rule),
          })) ?? [],
      };
    }) ?? [];
  return {
    catalogue: designerModel.catalogue.map((item) => ({
      ...item,
      active:
        item.id === designerModel.activeProject?.id,
      draft:
        item.id ===
          designerModel.activeProject?.id &&
        designerModel.draftProject !== null,
    })),
    projectName: project?.name ?? null,
    baseMapKind: project?.baseMap.kind ?? "osm",
    baseMapStyle: project?.baseMap.style ?? "voyager",
    draft: designerModel.draftProject !== null,
    canUndo: designerModel.historyPast.length > 0,
    canRedo: designerModel.historyFuture.length > 0,
    previewMode: designerModel.previewMode,
    layers,
    storageStatus: designerModel.storageStatus,
    storagePersisted: designerModel.storagePersisted,
    storageUsage: designerModel.storageUsage,
    storageQuota: designerModel.storageQuota,
    warnings: designerModel.warnings,
    error: designerModel.error,
    prompt: designerModel.prompt,
  };
}

function designerSurfaceActive(): boolean {
  return window.location.hash === "#design";
}

function syncGlobeSurface(): void {
  surfaceFsm.send(
    designerSurfaceActive()
      ? "hash-designer"
      : "hash-globe",
  );
  applySurfaceState();
}

function wireSurfaceInput(): void {
  const shellCanvas = document.getElementById(
    "globe-render",
  );
  shellCanvas?.addEventListener("pointerenter", () => {
    surfaceFsm.send("pointer-globe");
  });
  shellCanvas?.addEventListener("pointerdown", () => {
    surfaceFsm.send("pointer-globe");
  });
  shellCanvas?.addEventListener(
    "wheel",
    () => {
      surfaceFsm.send("pointer-globe");
    },
    { passive: true },
  );
  designerCanvas.addEventListener(
    "pointerenter",
    () => {
      surfaceFsm.send("pointer-designer");
    },
  );
  designerCanvas.addEventListener(
    "pointerdown",
    () => {
      surfaceFsm.send("pointer-designer");
    },
  );
  designerCanvas.addEventListener(
    "wheel",
    () => {
      surfaceFsm.send("pointer-designer");
    },
    { passive: true },
  );
}

function renderDesignerRoot(): void {
  const root = document.getElementById("designer-root");
  if (root === null) return;
  const active = document.activeElement;
  const activeField =
    active instanceof HTMLElement &&
    root.contains(active)
      ? active.dataset.field
      : undefined;
  const activeId =
    active instanceof HTMLElement
      ? active.dataset.id
      : undefined;
  const selectionStart =
    active instanceof HTMLInputElement
      ? active.selectionStart
      : null;
  const selectionEnd =
    active instanceof HTMLInputElement
      ? active.selectionEnd
      : null;
  root.innerHTML = renderDesigner(designerViewModel());
  const slot = document.getElementById(
    "designer-preview-slot",
  );
  if (
    slot !== null &&
    designerCanvas.parentElement !== slot
  ) {
    slot.append(designerCanvas);
  }
  syncGlobeSurface();
  if (activeField !== undefined) {
    const selector =
      '[data-field="' + activeField + '"]' +
      (activeId ? '[data-id="' + activeId + '"]' : "");
    const next = root.querySelector(selector);
    if (next instanceof HTMLElement) {
      next.focus();
      if (
        next instanceof HTMLInputElement &&
        selectionStart !== null &&
        selectionEnd !== null
      ) {
        next.setSelectionRange(
          selectionStart,
          selectionEnd,
        );
      }
    }
  }
  if (globe !== null) globe.resize();
}

async function executeDesignerEffect(
  effect: DesignerEffect,
): Promise<void> {
  try {
    if (effect.type === "store-project") {
      await executeStoreEffect(effect);
      dispatchDesigner(
        projectStored(designerModel, effect.project.id),
      );
      return;
    }
    if (effect.type === "load-project") {
      const loaded = await loadProject(effect.projectId);
      if (loaded === null) {
        dispatchDesigner(
          setDesignerError(
            designerModel,
            "Saved project payload was not found.",
          ),
        );
        return;
      }
      dispatchDesigner(projectLoaded(designerModel, loaded));
      return;
    }
    const blob = new Blob(
      [exportProjectJson(effect.project)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = effect.project.id + ".json";
    anchor.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Designer storage failed.";
    if (effect.type === "store-project") {
      dispatchDesigner(
        projectStoreFailed(
          designerModel,
          effect.project.id,
          message,
        ),
      );
    } else {
      dispatchDesigner(
        setDesignerError(designerModel, message),
      );
    }
  }
}

function dispatchDesigner(
  next: DesignerResult,
): void {
  designerModel = next.model;
  renderDesignerRoot();
  for (const effect of next.effects) {
    void executeDesignerEffect(effect);
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function selectedLayerId(): string | null {
  return designerModel.selectedLayerId;
}

function wireDesigner(): void {
  const root = document.getElementById("designer-root");
  if (root === null) return;
  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest("[data-action]");
    if (!(button instanceof HTMLElement)) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    switch (action) {
      case "new-project": {
        const input = document.getElementById(
          "designer-new-name",
        );
        const name =
          input instanceof HTMLInputElement &&
          input.value.trim().length > 0
            ? input.value.trim()
            : "Untitled design";
        dispatchDesigner(
          createProject(designerModel, {
            id: crypto.randomUUID(),
            name,
            layerId: crypto.randomUUID(),
            now: nowIso(),
          }),
        );
        break;
      }
      case "open-project":
        if (id) {
          dispatchDesigner(
            requestActivateProject(designerModel, id),
          );
        }
        break;
      case "save-draft":
        dispatchDesigner(
          requestSaveDraft(designerModel, nowIso()),
        );
        break;
      case "discard-draft":
        dispatchDesigner(discardDraft(designerModel));
        break;
      case "undo":
        dispatchDesigner(undo(designerModel));
        break;
      case "redo":
        dispatchDesigner(redo(designerModel));
        break;
      case "export-project":
        dispatchDesigner(
          exportActiveProject(designerModel),
        );
        break;
      case "add-label-layer": {
        const count =
          (designerProject()?.layers.length ?? 0) + 1;
        dispatchDesigner(
          addLabelLayer(
            designerModel,
            crypto.randomUUID(),
            "Label layer " + count,
          ),
        );
        break;
      }
      case "select-layer":
        dispatchDesigner(
          selectLayer(designerModel, id ?? null),
        );
        break;
      case "move-layer-up":
        if (id) {
          dispatchDesigner(
            moveLayer(designerModel, id, -1),
          );
        }
        break;
      case "move-layer-down":
        if (id) {
          dispatchDesigner(
            moveLayer(designerModel, id, 1),
          );
        }
        break;
      case "delete-layer":
        if (id) {
          dispatchDesigner(
            deleteLayer(designerModel, id),
          );
        }
        break;
      case "remove-rule": {
        const layerId = selectedLayerId();
        if (id && layerId !== null) {
          dispatchDesigner(
            removeLabelRule(designerModel, layerId, id),
          );
        }
        break;
      }
      case "add-hide-places":
        if (id) {
          dispatchDesigner(
            addLabelRule(designerModel, id, {
              id: crypto.randomUUID(),
              action: "hide",
              selector: {
                kind: "category",
                category: "place",
              },
            }),
          );
        }
        break;
      case "add-show-countries":
        if (id) {
          dispatchDesigner(
            addLabelRule(designerModel, id, {
              id: crypto.randomUUID(),
              action: "show",
              selector: {
                kind: "category",
                category: "country",
              },
            }),
          );
        }
        break;
      case "toggle-designer-fullscreen": {
        const app = document.getElementById(
          "designer-app",
        );
        if (app !== null) toggleFullscreen(app);
        break;
      }
    }
  });
  root.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const field = target.dataset.field;
    const id = target.dataset.id;
    if (field === "layer-name" && id) {
      dispatchDesigner(
        renameLayer(designerModel, id, target.value),
      );
    }
    if (field === "layer-opacity" && id) {
      dispatchDesigner(
        setLayerOpacity(
          designerModel,
          id,
          Number(target.value),
        ),
      );
    }
  });
  root.addEventListener("focusout", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.dataset.field === "layer-name"
    ) {
      designerModel = clearCoalesce(designerModel).model;
    }
  });
  root.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const field = target.dataset.field;
      const id = target.dataset.id;
      if (field === "layer-visible" && id) {
        dispatchDesigner(
          setLayerVisible(
            designerModel,
            id,
            target.checked,
          ),
        );
      }
      if (field === "preview-mode") {
        dispatchDesigner(
          setPreviewMode(designerModel, target.checked),
        );
      }
      if (field === "import-project") {
        const file = target.files?.[0];
        if (file !== undefined) {
          void file
            .text()
            .then((text) => {
              dispatchDesigner(
                importProject(
                  designerModel,
                  parseProjectJson(text),
                  crypto.randomUUID(),
                  nowIso(),
                ),
              );
            })
            .catch((error: unknown) => {
              dispatchDesigner(
                setDesignerError(
                  designerModel,
                  error instanceof Error
                    ? error.message
                    : "Import failed.",
                ),
              );
            });
        }
      }
      return;
    }
    if (target instanceof HTMLSelectElement) {
      const field = target.dataset.field;
      const project = designerProject();
      if (field === "basemap-kind") {
        dispatchDesigner(
          setBaseMap(
            designerModel,
            target.value === "natural-earth"
              ? { kind: "natural-earth" }
              : {
                  kind: "osm",
                  style:
                    project?.baseMap.style ?? "voyager",
                },
          ),
        );
      }
      if (field === "basemap-style") {
        dispatchDesigner(
          setBaseMap(designerModel, {
            kind: "osm",
            style: target.value,
          }),
        );
      }
    }
  });
}

async function initializeDesigner(): Promise<void> {
  try {
    const catalogue = await loadCatalogue();
    dispatchDesigner(
      catalogueLoaded(designerModel, catalogue),
    );
  } catch (error) {
    dispatchDesigner(
      storageInfoLoaded(designerModel, {
        persisted: null,
        usage: null,
        quota: null,
        status: "error",
        error:
          error instanceof Error
            ? error.message
            : "Catalogue load failed.",
      }),
    );
  }
  const info = await readStorageInfo();
  dispatchDesigner(
    storageInfoLoaded(designerModel, info),
  );
}

render();
renderDesignerRoot();
wireDesigner();
surfaceFsm.subscribe(() => {
  applySurfaceState();
});
wireFullscreen();
syncFullscreen();
syncGlobeSurface();
wireSurfaceInput();
window.addEventListener("hashchange", () => {
  renderDesignerRoot();
  syncGlobeSurface();
});
void initializeDesigner();
fsm.subscribe((state) => {
  updateShellState(state);
});
void startGlobe();
