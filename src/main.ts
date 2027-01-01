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
import type {
  GlobeDatasetPoint,
  GlobeHandle,
  GlobeSurface,
} from "./view/globe-view";
import {
  clusterTooltipCountText,
  clusterTooltipMeanRows,
  clusterTooltipMeanText,
  clusterTooltipTitle,
} from "./model/cluster-tooltip";
import { clusterPoints } from "./model/kmeans";
import {
  addDatasetLayer,
  adjustDatasetLayerClusterCount,
  setDatasetLayerClusterMethod,
  setDatasetLayerClusterVisualScale,
  setDatasetLayerClusteringEnabled,
  setDatasetLayerColor,
  setDatasetLayerSyncEnabled,
  setDatasetLayerTooltipField,
  setDatasetLayerTooltipsEnabled,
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
  renameLayer,
  requestActivateProject,
  requestSaveDraft,
  selectLayer,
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
  clearDesignerProjects,
  executeStoreEffect,
  exportProjectJson,
  loadCatalogue,
  loadProject,
  parseProjectJson,
  readStorageInfo,
} from "./controller/designer-storage";
import {
  validateLayerProject,
  datasetSourceSyncEnabled,
  defaultDatasetLayerPresentation,
  effectiveClusterCount,
  isDatasetLayer,
  layerProjectSchemaVersion,
  parseProjectExportArtifact,
  presentationForRestoredDatasetLayer,
  sharedProjectRestoreFromParams,
  shareParamsForProject,
  type DatasetLayerPayload,
  type DatasetDesignLayer,
  type DesignerModel,
  type LayerProject,
  type SharedProjectRestore,
} from "./model/layer-project";
import { renderDesigner } from "./view/designer-view";
import type {
  DesignerLayerItem,
  DesignerViewModel,
} from "./view/designer-view";
import {
  curatedCatalogEntries,
  globalPowerPlantsCatalogEntry,
  type CatalogEntry,
} from "./model/data-catalog";
import {
  clearanceImpact,
  clearanceIsEmpty,
  validateDatasetRows,
  type ClearanceLevel,
  type DatasetPoint,
} from "./model/dataset";
import {
  decodeDatasetExploration,
  encodeDatasetExploration,
  suggestedFacetFields,
  toggleDatasetSort,
  validateDatasetExploration,
  withFacetField,
  withFacetFilter,
  withPageCursor,
  withoutDatasetFilter,
  withoutFacetField,
  type DatasetExploration,
  type DatasetFilter,
  type DatasetFilterOperator,
  type DatasetFilterValue,
} from "./model/dataset-exploration";
import {
  initialDataModel,
  type DataModel,
} from "./model/data-state";
import {
  affectedProjectNamesForSnapshots,
  catalogEntrySelected,
  clearanceCancelled,
  clearanceFailed,
  clearanceRequested,
  clearanceStarted,
  clearanceSucceeded,
  dataErrorShown,
  dataNoticeShown,
  localDataSummaryLoaded,
  pinFailed,
  pinProgressed,
  pinStarted,
  pinSucceeded,
  previewLoadFailed,
  previewLoadProgressed,
  previewLoadStarted,
  previewLoadSucceeded,
  snapshotsLoaded,
} from "./controller/data-controller";
import {
  fetchDatasettePinRows,
  fetchDatasettePreview,
  type DatasetteFetch,
  type DatasettePinRows,
  type DatasettePreviewResult,
  type DatasetteProgress,
  type DatasetteResult,
} from "./controller/datasette-client";
import {
  fetchStaticUrlPinRows,
  fetchStaticUrlPreview,
} from "./controller/static-url-client";
import {
  fetchAdapterPinRows,
  fetchAdapterPreview,
} from "./controller/adapter-client";
import {
  clearAllLocalDataStorage,
  clearFetchedData,
  clearPreviewCache,
  loadSnapshotMetadata,
  readLocalDataSummary,
  storePreviewCache,
  storeSnapshot,
} from "./controller/data-storage";
import { DataWorkerClient } from
  "./controller/data-worker-client";
import {
  renderData,
  renderDataStorage,
} from "./view/data-view";
import type { DataViewModel } from "./view/data-view";
import {
  fetchProjectCatalogIndex,
  fetchProjectCatalogRestore,
} from "./controller/project-catalog-client";
import type {
  ProjectCatalogEntry,
  ProjectCatalogIndex,
} from "./model/project-catalog";
import { renderProjectCatalog } from
  "./view/project-catalog-view";
import "./view/shell.css";
import "./view/designer.css";
import "./view/data.css";
import "./view/project-catalog.css";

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
  renderDatasetTooltip();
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
  document
    .querySelector(
      "[data-action=toggle-data-fullscreen]")
    ?.setAttribute(
      "aria-pressed",
      String(state.startsWith("data-fullscreen")),
    );
}

function syncFullscreen(): void {
  const el = document.fullscreenElement;
  if (el === document.getElementById("globe-canvas")) {
    surfaceFsm.send("enter-globe-fullscreen");
  } else if (
    el === document.getElementById("designer-root")
  ) {
    surfaceFsm.send("enter-designer-fullscreen");
  } else if (
    el === document.getElementById("data-root")
  ) {
    surfaceFsm.send("enter-data-fullscreen");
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
      positionDatasetTooltip();
    });
    globe.onDatasetPointPick((id, surface) => {
      selectedTooltipSurface = surface;
      selectedTooltipId =
        id === selectedTooltipId ? null : id;
      renderDatasetTooltip();
    });
    globeState = withEngine(
      globeState, globe.engineKind);
    fsm.send("ready");
    syncDatasetPoints();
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


const defaultDataEntry = globalPowerPlantsCatalogEntry;

const clearanceLevels: readonly ClearanceLevel[] = [
  "preview-cache",
  "fetched-data",
  "designer-projects",
  "all-local-data",
];

function catalogEntryById(
  catalogEntryId: string,
): CatalogEntry | null {
  return (
    curatedCatalogEntries.find(
      (entry) =>
        entry.catalogEntryId === catalogEntryId,
    ) ?? null
  );
}

function defaultExploration(
  entry: CatalogEntry,
): DatasetExploration {
  return {
    filters: [],
    facetFields: suggestedFacetFields(entry),
    sort: null,
    pageCursor: null,
  };
}

function explorationQueryFromHash(
  hash: string,
): string | null {
  if (hash === "#data") return "";
  if (hash.startsWith("#data?")) {
    return hash.slice("#data?".length);
  }
  return null;
}

type ParsedDataHash = {
  readonly entry: CatalogEntry;
  readonly exploration: DatasetExploration;
  readonly error: string | null;
};

function parseDataHash(
  hash: string,
): ParsedDataHash | null {
  const query = explorationQueryFromHash(hash);
  if (query === null) return null;
  if (query === "") {
    return {
      entry: defaultDataEntry,
      exploration: defaultExploration(defaultDataEntry),
      error: null,
    };
  }
  const params = new URLSearchParams(query);
  const datasetIds = params.getAll("dataset");
  if (datasetIds.length > 1) {
    return {
      entry: defaultDataEntry,
      exploration: defaultExploration(defaultDataEntry),
      error: "Dataset parameter is duplicated.",
    };
  }
  const catalogEntryId =
    datasetIds[0] ?? defaultDataEntry.catalogEntryId;
  const entry = catalogEntryById(catalogEntryId);
  if (entry === null) {
    return {
      entry: defaultDataEntry,
      exploration: defaultExploration(defaultDataEntry),
      error: "Unknown Dataset: " + catalogEntryId,
    };
  }
  params.delete("dataset");
  const explorationQuery = params.toString();
  if (explorationQuery === "") {
    return {
      entry,
      exploration: defaultExploration(entry),
      error: null,
    };
  }
  const decoded = decodeDatasetExploration(
    entry,
    explorationQuery,
  );
  if (!decoded.ok) {
    return {
      entry,
      exploration: defaultExploration(entry),
      error: decoded.errors.join("\n"),
    };
  }
  return {
    entry,
    exploration: decoded.value,
    error: null,
  };
}

function initialDataState(): ParsedDataHash {
  return (
    parseDataHash(window.location.hash) ?? {
      entry: defaultDataEntry,
      exploration: defaultExploration(defaultDataEntry),
      error: null,
    }
  );
}

const initialData = initialDataState();

let dataModel: DataModel = {
  ...initialDataModel(
    initialData.entry.catalogEntryId,
    initialData.exploration,
  ),
  error: initialData.error,
};

function dataEntry(): CatalogEntry {
  const entry = catalogEntryById(
    dataModel.catalogEntryId,
  );
  if (entry === null) {
    throw new Error(
      "Selected Dataset is not in the catalog: " +
        dataModel.catalogEntryId,
    );
  }
  return entry;
}

let dataAbort: AbortController | null = null;
let dataWorker: DataWorkerClient | null = null;
let dataOperationId = 0;
let dataStorageRefreshId = 0;
type DatasetTooltipTarget =
  | {
      readonly kind: "point";
      readonly longitude: number;
      readonly latitude: number;
      readonly fields: readonly string[];
      readonly row: Readonly<Record<string, unknown>>;
    }
  | {
      readonly kind: "cluster";
      readonly longitude: number;
      readonly latitude: number;
      readonly title: string;
      readonly count: number;
      readonly fields: readonly string[];
      readonly rows: readonly Readonly<
        Record<string, unknown>
      >[];
      readonly memberIndices: readonly number[];
    };
const emptyDatasetPoints: readonly DatasetPoint[] = [];
let renderedDatasetInputs: readonly unknown[] = [];
const clusterCache = new WeakMap<
  object,
  Map<number, ReturnType<typeof clusterPoints>>
>();
let tooltipTargets =
  new Map<string, DatasetTooltipTarget>();
let selectedTooltipId: string | null = null;
let selectedTooltipSurface: GlobeSurface = "globe";
let tooltipElement: HTMLDivElement | null = null;
const browserFetch = (
  url: string,
  init?: RequestInit,
): Promise<Response> =>
  fetch(url, init);

function explorationHash(
  exploration: DatasetExploration,
): string {
  const query = encodeDatasetExploration(exploration);
  return (
    "#data?dataset=" +
    dataModel.catalogEntryId +
    (query === "" ? "" : "&" + query)
  );
}

function explorationUrl(): string {
  return (
    window.location.origin +
    window.location.pathname +
    window.location.search +
    explorationHash(dataModel.exploration)
  );
}

function filterLabel(filter: DatasetFilter): string {
  const operators: Record<
    DatasetFilter["operator"],
    string
  > = {
    exact: "is exactly",
    contains: "contains",
    gt: "is greater than",
    gte: "is at least",
    lt: "is less than",
    lte: "is at most",
    "is-null": "is null",
    "is-not-null": "is not null",
  };
  const value =
    filter.value === null
      ? ""
      : " " + JSON.stringify(filter.value);
  return (
    filter.field +
    " " +
    operators[filter.operator] +
    value
  );
}

function countLabel(
  count: number,
  singular: string,
  plural: string,
): string {
  return (
    count.toLocaleString("en-US") +
    " " +
    (count === 1 ? singular : plural)
  );
}

function formatDataBytes(
  value: number | null,
): string {
  if (value === null) return "unknown size";
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) {
    return (value / 1024).toFixed(1) + " KB";
  }
  return (value / (1024 * 1024)).toFixed(1) + " MB";
}

function clearanceTitle(
  level: ClearanceLevel,
): string {
  switch (level) {
    case "preview-cache":
      return "preview cache";
    case "fetched-data":
      return "fetched Snapshots";
    case "designer-projects":
      return "Designer projects";
    case "all-local-data":
      return "all local data";
  }
}

function clearanceDetail(
  level: ClearanceLevel,
): string {
  const summary = dataModel.localDataSummary;
  if (summary === null) {
    return "Storage summary loading.";
  }
  switch (level) {
    case "preview-cache":
      return (
        countLabel(
          summary.previewCacheItems,
          "cached preview",
          "cached previews",
        ) +
        " · " +
        formatDataBytes(summary.previewCacheBytes)
      );
    case "fetched-data":
      return (
        countLabel(
          summary.snapshotCount,
          "Snapshot",
          "Snapshots",
        ) +
        " · " +
        formatDataBytes(summary.snapshotBytes)
      );
    case "designer-projects":
      return (
        countLabel(
          summary.designerProjectCount,
          "project",
          "projects",
        ) +
        " · " +
        countLabel(
          summary.designerDraftCount,
          "draft",
          "drafts",
        ) +
        " · " +
        countLabel(
          summary.catalogueMetadataCount,
          "Catalogue Metadata item",
          "Catalogue Metadata items",
        ) +
        " · " +
        formatDataBytes(summary.designerBytes)
      );
    case "all-local-data": {
      const total =
        summary.previewCacheItems +
        summary.snapshotCount +
        summary.designerProjectCount +
        summary.designerDraftCount +
        summary.catalogueMetadataCount;
      return (
        countLabel(total, "item", "items") +
        " across preview cache, Snapshots, and Designer projects"
      );
    }
  }
}

function dataViewModel(): DataViewModel {
  const preview = dataModel.preview;
  const exploration = dataModel.exploration;
  const entry = dataEntry();
  const facetFieldNames = [
    ...new Set([
      ...suggestedFacetFields(entry),
      ...exploration.facetFields,
    ]),
  ];
  const pending = dataModel.pendingClearance;
  const pendingImpact =
    pending === null ? null : clearanceImpact(pending);
  return {
    catalogEntries: curatedCatalogEntries.map(
      (catalogEntry) => ({
        id: catalogEntry.catalogEntryId,
        title: catalogEntry.title,
        provider: catalogEntry.provider,
        declaredRowCount:
          catalogEntry.declaredRowCount,
        selected:
          catalogEntry.catalogEntryId ===
          dataModel.catalogEntryId,
      }),
    ),
    catalogSelectionDisabled:
      dataModel.status === "pinning" ||
      dataModel.status === "clearing",
    title: entry.title,
    provider: entry.provider,
    creatorsLabel: entry.creators.join(", "),
    homepage: entry.homepage,
    licenseName: entry.license.name,
    licenseUrl: entry.license.url,
    attribution: entry.attribution,
    termsUrl: entry.termsUrl,
    declaredRowCount: entry.declaredRowCount,
    categoryLabel: entry.category,
    formatLabel:
      entry.format === "datasette-json-rows"
        ? "Datasette JSON rows"
        : entry.format === "csv"
          ? "CSV"
          : entry.format === "geojson"
            ? "GeoJSON"
            : entry.format === "json"
              ? "JSON"
              : entry.format === "stac-json"
                ? "STAC JSON"
                : entry.format,
    geometryLabel: entry.geometryKind,
    updateCadence: entry.updateCadence,
    status: dataModel.status,
    busy: dataModel.status !== "idle",
    progressText: dataModel.progressText,
    error: dataModel.error,
    notice: dataModel.notice,
    explorationUrl: explorationUrl(),
    hasPreview: preview !== null,
    hasPageCursor: exploration.pageCursor !== null,
    filters: exploration.filters.map(
      (filter, index) => ({
        index,
        label: filterLabel(filter),
      }),
    ),
    filterFields: entry.schema
      .filter((field) => field.type !== "geometry")
      .map((field) => ({
        name: field.name,
        type: field.type,
        nullable: field.nullable,
      })),
    facetFields: facetFieldNames.map((field) => ({
      field,
      selected: exploration.facetFields.includes(field),
    })),
    facets:
      preview?.facets.map((facet) => ({
        field: facet.field,
        truncated: facet.truncated,
        values: facet.values.map((value) => ({
          label:
            value.value === null
              ? "(null)"
              : String(value.value),
          valueJson: JSON.stringify(value.value),
          count: value.count,
          selected: value.selected,
        })),
      })) ?? [],
    columns: entry.schema.map((field) => ({
      name: field.name,
      unit: field.unit,
      sortDirection:
        exploration.sort?.field === field.name
          ? exploration.sort.direction
          : null,
    })),
    rows:
      preview?.rows.map((row) => ({
        cells: entry.schema.map((field) => {
          const value = row[field.name] ?? null;
          if (value === null) return null;
          return typeof value === "object"
            ? value.coordinates.join(", ")
            : String(value);
        }),
      })) ?? [],
    filteredRowCount: preview?.filteredRowCount ?? null,
    totalRowCount: preview?.totalRowCount ?? null,
    fetchedAt: preview?.fetchedAt ?? null,
    samplePointCount: preview?.samplePoints.length ?? 0,
    nextPageCursor: preview?.nextPageCursor ?? null,
    exportLinks: dataModel.exportLinks,
    fullPinBlocker:
      preview?.fullPinBlocker ??
      "Load the preview before pinning.",
    filteredPinBlocker:
      preview?.filteredPinBlocker ??
      "Load the preview before pinning.",
    snapshots: dataModel.snapshots.map((snapshot) => ({
      id: snapshot.id,
      title: snapshot.title,
      featureCount: snapshot.featureCount,
      fetchedAt: snapshot.fetchedAt,
      fetchedBytes: snapshot.fetchedBytes,
      storedBytes: snapshot.storedBytes,
      licenseLabel:
        snapshot.licenseSpdxId ??
        "license in Snapshot provenance",
      attribution: snapshot.attribution,
      contentHash: snapshot.contentHash,
    })),
    clearances: clearanceLevels.map((level) => {
      const impact = clearanceImpact(level);
      const summary = dataModel.localDataSummary;
      return {
        level,
        title: clearanceTitle(level),
        detail: clearanceDetail(level),
        removes: impact.removes,
        keeps: impact.keeps,
        disabled:
          summary === null ||
          clearanceIsEmpty(level, summary),
      };
    }),
    pendingClearance:
      pending === null || pendingImpact === null
        ? null
        : {
            level: pending,
            title: clearanceTitle(pending),
            removes: pendingImpact.removes,
            keeps: pendingImpact.keeps,
            affectedProjectNames:
              dataModel.affectedProjectNames,
            showAffectedProjects:
              pending === "fetched-data" ||
              pending === "all-local-data",
          },
  };
}

function errorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error
    ? error.message
    : fallback;
}

function progressLabel(
  progress: DatasetteProgress,
): string {
  const label =
    progress.phase === "preview-points"
      ? "Loading sampled globe points"
      : "Fetching rows to pin";
  const rowsLabel =
    progress.totalRows === null
      ? progress.rowsFetched.toLocaleString("en-US") +
        " rows so far"
      : progress.rowsFetched.toLocaleString("en-US") +
        " of " +
        progress.totalRows.toLocaleString("en-US") +
        " rows";
  return (
    label +
    ": " +
    rowsLabel +
    " \u00b7 " +
    formatDataBytes(progress.fetchedBytes) +
    " fetched."
  );
}

function datasetLayerPoints(
  layer: DatasetDesignLayer,
): GlobeDatasetPoint[] {
  const presentation = layer.payload.presentation;
  const points = layer.payload.points;
  if (presentation.clusteringEnabled) {
    const count = effectiveClusterCount(presentation);
    if (count !== null && count > 0) {
      let byCount = clusterCache.get(points);
      if (byCount === undefined) {
        byCount = new Map();
        clusterCache.set(points, byCount);
      }
      let clusters = byCount.get(count);
      if (clusters === undefined) {
        clusters = clusterPoints(points, count);
        byCount.set(count, clusters);
      }
      const pickable = presentation.tooltipsEnabled;
      const selectedFields = layer.payload.fields.filter(
        (field) => presentation.tooltipFields.includes(field),
      );
      const rows = pickable
        ? points.map((point) => point.row)
        : [];
      return clusters.map((cluster, index) => {
        const id = layer.id + ":cluster:" + String(index);
        if (pickable) {
          tooltipTargets.set(id, {
            kind: "cluster",
            longitude: cluster.longitude,
            latitude: cluster.latitude,
            title: clusterTooltipTitle(
              layer.payload.source.catalogEntryId,
              layer.payload.source.title,
            ),
            count: cluster.count,
            fields: selectedFields,
            rows,
            memberIndices: cluster.memberIndices,
          });
        }
        return {
          ...(pickable ? { id } : {}),
          longitude: cluster.longitude,
          latitude: cluster.latitude,
          color: presentation.color,
          opacity: layer.opacity,
          scale:
            Math.sqrt(cluster.count) *
            presentation.clusterVisualScale,
        };
      });
    }
  }
  const pickable = presentation.tooltipsEnabled;
  return points.map((point, index) => {
    const id = layer.id + ":" + String(index);
    if (pickable) {
      tooltipTargets.set(id, {
        kind: "point",
        longitude: point.longitude,
        latitude: point.latitude,
        fields: presentation.tooltipFields,
        row: point.row,
      });
    }
    return {
      ...(pickable ? { id } : {}),
      longitude: point.longitude,
      latitude: point.latitude,
      color: presentation.color,
      opacity: layer.opacity,
    };
  });
}
function syncDatasetPoints(): void {
  if (globe === null) return;
  const project = designerProject();
  const datasetLayers =
    project?.layers.filter(isDatasetLayer) ?? [];
  const previewLayer = designerModel.previewMode
    ? datasetLayers.find(
        (layer) =>
          layer.id === designerModel.selectedLayerId,
      )
    : undefined;
  const layers = designerModel.previewMode
    ? previewLayer === undefined
      ? []
      : [previewLayer]
    : datasetLayers.filter((layer) => layer.visible);
  const sample =
    layers.length === 0 && !designerModel.previewMode
      ? dataModel.preview?.samplePoints ??
        emptyDatasetPoints
      : emptyDatasetPoints;
  const inputs: readonly unknown[] = [
    sample,
    designerModel.previewMode,
    designerModel.selectedLayerId,
    ...layers,
  ];
  if (
    inputs.length === renderedDatasetInputs.length &&
    inputs.every(
      (input, index) =>
        input === renderedDatasetInputs[index],
    )
  ) {
    renderDatasetTooltip();
    return;
  }
  renderedDatasetInputs = inputs;
  tooltipTargets = new Map();
  const points: GlobeDatasetPoint[] = [
    ...sample,
    ...layers.flatMap(datasetLayerPoints),
  ];
  if (
    selectedTooltipId !== null &&
    !tooltipTargets.has(selectedTooltipId)
  ) {
    selectedTooltipId = null;
  }
  globe.setDatasetPoints(points);
  renderDatasetTooltip();
}

function tooltipValueText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return typeof value === "object"
    ? JSON.stringify(value)
    : String(value);
}

function positionDatasetTooltip(): void {
  const target =
    selectedTooltipId === null
      ? undefined
      : tooltipTargets.get(selectedTooltipId);
  if (
    globe === null ||
    tooltipElement === null ||
    target === undefined ||
    selectedTooltipSurface !==
      surfaceOf(surfaceFsm.state)
  ) {
    if (tooltipElement !== null) {
      tooltipElement.hidden = true;
    }
    return;
  }
  const container =
    selectedTooltipSurface === "designer"
      ? designerCanvas.parentElement
      : document.getElementById("globe-canvas");
  const projected = globe.projectPoint(
    target.longitude,
    target.latitude,
  );
  if (
    container === null ||
    projected === null ||
    !projected.visible
  ) {
    tooltipElement.hidden = true;
    return;
  }
  if (tooltipElement.parentElement !== container) {
    container.append(tooltipElement);
  }
  tooltipElement.hidden = false;
  const half = tooltipElement.offsetWidth / 2;
  const width = container.clientWidth;
  const x = Math.min(
    Math.max(projected.x, half + 8),
    Math.max(half + 8, width - half - 8),
  );
  tooltipElement.style.left = String(x) + "px";
  tooltipElement.style.top =
    String(projected.y) + "px";
}

function renderDatasetTooltip(): void {
  const target =
    selectedTooltipId === null
      ? undefined
      : tooltipTargets.get(selectedTooltipId);
  if (target === undefined) {
    if (tooltipElement !== null) {
      tooltipElement.hidden = true;
    }
    return;
  }
  if (tooltipElement === null) {
    tooltipElement = document.createElement("div");
    tooltipElement.className = "dataset-tooltip";
    tooltipElement.setAttribute("role", "status");
  }
  if (target.kind === "cluster") {
    const title = document.createElement("div");
    title.className = "dataset-tooltip-title";
    title.textContent = target.title;
    const count = document.createElement("div");
    count.className = "dataset-tooltip-count";
    count.textContent = clusterTooltipCountText(target.count);
    const meanRows = clusterTooltipMeanRows(
      target.fields,
      target.rows,
      target.memberIndices,
    );
    tooltipElement.replaceChildren(
      title,
      count,
      ...meanRows.map((meanRow) => {
        const row = document.createElement("div");
        row.className = "dataset-tooltip-row";
        const name = document.createElement("span");
        name.className = "dataset-tooltip-field";
        name.textContent = meanRow.field;
        const value = document.createElement("span");
        value.className = "dataset-tooltip-value";
        value.textContent = clusterTooltipMeanText(meanRow);
        row.append(name, value);
        return row;
      }),
    );
    positionDatasetTooltip();
    return;
  }
  const fields =
    target.fields.length > 0
      ? target.fields
      : ["longitude", "latitude"];
  tooltipElement.replaceChildren(
    ...fields.map((field) => {
      const row = document.createElement("div");
      row.className = "dataset-tooltip-row";
      const name = document.createElement("span");
      name.className = "dataset-tooltip-field";
      name.textContent = field;
      const value = document.createElement("span");
      value.className = "dataset-tooltip-value";
      value.textContent = tooltipValueText(
        target.fields.length === 0 &&
          field === "longitude"
          ? target.longitude
          : target.fields.length === 0 &&
              field === "latitude"
            ? target.latitude
            : target.row[field],
      );
      row.append(name, value);
      return row;
    }),
  );
  positionDatasetTooltip();
}
function dataFocusSelector(
  root: HTMLElement,
): string | null {
  const active = document.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    !root.contains(active)
  ) {
    return null;
  }
  const attributes = [
    ["action", "data-action"],
    ["field", "data-field"],
    ["facetField", "data-facet-field"],
    ["fieldName", "data-field-name"],
    ["index", "data-index"],
    ["level", "data-level"],
  ] as const;
  const parts = attributes.flatMap(([key, attribute]) => {
    const value = active.dataset[key];
    return value === undefined
      ? []
      : ["[" + attribute + "=" + JSON.stringify(value) + "]"];
  });
  if (parts.length > 0) return parts.join("");
  return active.id === "" ? null : "#" + active.id;
}

function renderDataRoot(): void {
  const root = document.getElementById("data-root");
  if (root === null) return;
  const values = new Map<string, string>();
  root
    .querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      "input[id], select[id]",
    )
    .forEach((element) => {
      if (
        element.id !== "data-exploration-url" &&
        element.id !== "data-catalog-entry"
      ) {
        values.set(element.id, element.value);
      }
    });
  const tableWrap = root.querySelector(".data-table-wrap");
  const tableScrollTop =
    tableWrap instanceof HTMLElement
      ? tableWrap.scrollTop
      : 0;
  const tableScrollLeft =
    tableWrap instanceof HTMLElement
      ? tableWrap.scrollLeft
      : 0;
  const focusSelector = dataFocusSelector(root);
  const active = document.activeElement;
  const selectionStart =
    active instanceof HTMLInputElement
      ? active.selectionStart
      : null;
  const selectionEnd =
    active instanceof HTMLInputElement
      ? active.selectionEnd
      : null;
  root.innerHTML = renderData(dataViewModel());
  root
    .querySelector(
      "[data-action=toggle-data-fullscreen]",
    )
    ?.setAttribute(
      "aria-pressed",
      String(document.fullscreenElement === root),
    );
  values.forEach((value, id) => {
    const element = document.getElementById(id);
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLSelectElement
    ) {
      element.value = value;
    }
  });
  const nextTableWrap =
    root.querySelector(".data-table-wrap");
  if (nextTableWrap instanceof HTMLElement) {
    nextTableWrap.scrollTop = tableScrollTop;
    nextTableWrap.scrollLeft = tableScrollLeft;
  }
  if (focusSelector !== null) {
    const next = root.querySelector(focusSelector);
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
}

function dispatchData(next: DataModel): void {
  const previous = dataModel;
  dataModel = next;
  renderDataRoot();
  if (
    previous.localDataSummary !==
      next.localDataSummary ||
    previous.snapshots !== next.snapshots ||
    previous.pendingClearance !==
      next.pendingClearance ||
    previous.affectedProjectNames !==
      next.affectedProjectNames ||
    previous.status !== next.status
  ) {
    renderDesignerRoot();
  }
  syncDatasetPoints();
}

async function refreshDataStorage(): Promise<boolean> {
  const refreshId = ++dataStorageRefreshId;
  try {
    const [snapshots, summary] = await Promise.all([
      loadSnapshotMetadata(),
      readLocalDataSummary(
        designerModel.draftProject === null ? 0 : 1,
      ),
    ]);
    if (refreshId !== dataStorageRefreshId) return true;
    dispatchData(
      localDataSummaryLoaded(
        snapshotsLoaded(dataModel, snapshots),
        summary,
      ),
    );
    return true;
  } catch (error) {
    if (refreshId !== dataStorageRefreshId) return true;
    dispatchData(
      dataErrorShown(dataModel, [
        "Storage summary failed: " +
          errorMessage(error, "IndexedDB read failed."),
      ]),
    );
    return false;
  }
}

function syncExplorationHash(
  exploration: DatasetExploration,
): void {
  window.history.replaceState(
    null,
    "",
    explorationHash(exploration),
  );
}

type DatasetClientOptions = {
  readonly fetch: DatasetteFetch;
  readonly signal: AbortSignal;
  readonly onProgress: (
    progress: DatasetteProgress,
  ) => void;
};

function unsupportedSourceResult<T>(
  entry: CatalogEntry,
): DatasetteResult<T> {
  return {
    ok: false,
    errors: [
      "Dataset source is not supported yet: " +
        entry.source.kind,
    ],
  };
}

function fetchDatasetPreview(
  entry: CatalogEntry,
  exploration: DatasetExploration,
  options: DatasetClientOptions,
): Promise<DatasetteResult<DatasettePreviewResult>> {
  switch (entry.source.kind) {
    case "datasette":
      return fetchDatasettePreview(
        entry,
        exploration,
        options,
      );
    case "static-url":
      return fetchStaticUrlPreview(
        entry,
        exploration,
        options,
      );
    case "json-api":
    case "stac":
      return fetchAdapterPreview(
        entry,
        exploration,
        options,
      );
    case "repository":
      return Promise.resolve(
        unsupportedSourceResult(entry),
      );
  }
}

function fetchDatasetPinRows(
  entry: CatalogEntry,
  filters: readonly DatasetFilter[],
  options: DatasetClientOptions,
): Promise<DatasetteResult<DatasettePinRows>> {
  switch (entry.source.kind) {
    case "datasette":
      return fetchDatasettePinRows(
        entry,
        filters,
        options,
      );
    case "static-url":
      return fetchStaticUrlPinRows(
        entry,
        filters,
        options,
      );
    case "json-api":
    case "stac":
      return fetchAdapterPinRows(
        entry,
        filters,
        options,
      );
    case "repository":
      return Promise.resolve(
        unsupportedSourceResult(entry),
      );
  }
}

async function loadDataPreview(
  exploration: DatasetExploration,
): Promise<void> {
  if (
    dataModel.status === "pinning" ||
    dataModel.status === "clearing"
  ) {
    return;
  }
  const entry = dataEntry();
  const operationId = ++dataOperationId;
  dataAbort?.abort();
  const abort = new AbortController();
  dataAbort = abort;
  dispatchData(
    previewLoadStarted(dataModel, exploration),
  );
  syncExplorationHash(exploration);
  try {
    const result = await fetchDatasetPreview(
      entry,
      exploration,
      {
        fetch: browserFetch,
        signal: abort.signal,
        onProgress: (progress) => {
          if (operationId !== dataOperationId) return;
          dispatchData(
            previewLoadProgressed(
              dataModel,
              progressLabel(progress),
            ),
          );
        },
      },
    );
    if (operationId !== dataOperationId) return;
    if (!result.ok) {
      dispatchData(
        previewLoadFailed(dataModel, result.errors),
      );
      return;
    }
    dispatchData(
      previewLoadSucceeded(
        dataModel,
        result.value.preview,
        result.value.exportLinks,
      ),
    );
    let cacheError: string | null = null;
    try {
      await storePreviewCache(
        result.value.preview,
        nowIso(),
      );
    } catch (error) {
      cacheError = errorMessage(
        error,
        "IndexedDB write failed.",
      );
    }
    const refreshed = await refreshDataStorage();
    if (cacheError !== null && refreshed) {
      dispatchData(
        dataErrorShown(dataModel, [
          "Preview loaded, but preview cache storage failed: " +
            cacheError,
        ]),
      );
    }
  } catch (error) {
    if (operationId !== dataOperationId) return;
    dispatchData(
      previewLoadFailed(dataModel, [
        errorMessage(error, "Preview load failed."),
      ]),
    );
  } finally {
    if (dataAbort === abort) dataAbort = null;
  }
}

async function pinData(
  scope: "full" | "filtered",
): Promise<void> {
  if (dataModel.status !== "idle") return;
  const preview = dataModel.preview;
  if (preview === null) {
    dispatchData(
      dataErrorShown(dataModel, [
        "Load the preview before pinning.",
      ]),
    );
    return;
  }
  const blocker =
    scope === "full"
      ? preview.fullPinBlocker
      : preview.filteredPinBlocker;
  if (blocker !== null) {
    dispatchData(dataErrorShown(dataModel, [blocker]));
    return;
  }
  const filters =
    scope === "full"
      ? []
      : preview.exploration.filters;
  const entry = dataEntry();
  const operationId = ++dataOperationId;
  dataAbort?.abort();
  const abort = new AbortController();
  dataAbort = abort;
  dispatchData(
    pinStarted(
      dataModel,
      scope === "full"
        ? "Fetching full dataset rows to pin."
        : "Fetching filtered rows to pin.",
    ),
  );
  try {
    const result = await fetchDatasetPinRows(
      entry,
      filters,
      {
        fetch: browserFetch,
        signal: abort.signal,
        onProgress: (progress) => {
          if (operationId !== dataOperationId) return;
          dispatchData(
            pinProgressed(
              dataModel,
              progressLabel(progress),
            ),
          );
        },
      },
    );
    if (operationId !== dataOperationId) return;
    if (!result.ok) {
      dispatchData(pinFailed(dataModel, result.errors));
      return;
    }
    dispatchData(
      pinProgressed(
        dataModel,
        "Building Snapshot in worker.",
      ),
    );
    dataWorker ??= new DataWorkerClient();
    const artifact = await dataWorker.buildSnapshot({
      entry,
      id: "snapshot-" + crypto.randomUUID(),
      fetchedAt: result.value.fetchedAt,
      fetchedBytes: result.value.fetchedBytes,
      rows: result.value.rows,
      explorationFilters:
        result.value.explorationFilters,
    });
    if (operationId !== dataOperationId) return;
    dispatchData(
      pinProgressed(dataModel, "Storing Snapshot."),
    );
    const metadata = await storeSnapshot(artifact);
    dispatchData(pinSucceeded(dataModel, metadata));
    await refreshDataStorage();
  } catch (error) {
    if (operationId !== dataOperationId) return;
    dispatchData(
      pinFailed(dataModel, [
        errorMessage(error, "Pin failed."),
      ]),
    );
  } finally {
    if (dataAbort === abort) dataAbort = null;
  }
}

async function addDatasetLayerFromCatalog(): Promise<void> {
  if (
    addingDatasetLayer ||
    designerShareRestoreAbort !== null ||
    dataModel.status !== "idle"
  ) {
    return;
  }
  const preview = dataModel.preview;
  if (designerProject() === null || preview === null) {
    return;
  }
  if (preview.filteredPinBlocker !== null) {
    dispatchDesigner(
      setDesignerError(
        designerModel,
        preview.filteredPinBlocker,
      ),
    );
    return;
  }
  const entry = catalogEntryById(preview.catalogEntryId);
  if (entry === null) {
    dispatchDesigner(
      setDesignerError(
        designerModel,
        "Dataset Catalog entry is no longer available.",
      ),
    );
    return;
  }
  addingDatasetLayer = true;
  datasetLayerProgress = "Fetching represented rows.";
  designerShareStatus = null;
  renderDesignerRoot();
  const operationId = ++dataOperationId;
  dataAbort?.abort();
  const abort = new AbortController();
  dataAbort = abort;
  try {
    const result = await fetchDatasetPinRows(
      entry,
      preview.exploration.filters,
      {
        fetch: browserFetch,
        signal: abort.signal,
        onProgress: (progress) => {
          if (operationId !== dataOperationId) return;
          datasetLayerProgress = progressLabel(progress);
          renderDesignerRoot();
        },
      },
    );
    if (operationId !== dataOperationId) return;
    if (!result.ok) {
      dispatchDesigner(
        setDesignerError(designerModel, result.errors.join(" ")),
      );
      return;
    }
    datasetLayerProgress = "Validating represented rows.";
    renderDesignerRoot();
    const validation = validateDatasetRows(
      entry,
      result.value.rows,
    );
    if (!validation.ok) {
      dispatchDesigner(
        setDesignerError(designerModel, validation.errors.join(" ")),
      );
      return;
    }
    const fields = entry.schema.map((field) => field.name);
    const points = validation.points.flatMap((point, index) => {
      const row = validation.rows[index];
      return row === undefined
        ? []
        : [
            {
              longitude: point.longitude,
              latitude: point.latitude,
              row,
            },
          ];
    });
    const payload: DatasetLayerPayload = {
      source: {
        catalogEntryId: entry.catalogEntryId,
        title: entry.title,
        provider: entry.provider,
        exploration: {
          filters: preview.exploration.filters,
          facetFields: preview.exploration.facetFields,
          sort: preview.exploration.sort,
          pageCursor: null,
        },
        representedRowCount: result.value.rowCount,
        totalRowCount: preview.totalRowCount,
        fetchedAt: result.value.fetchedAt,
      },
      fields,
      points,
      presentation: defaultDatasetLayerPresentation(fields),
    };
    dispatchDesigner(
      addDatasetLayer(
        designerModel,
        crypto.randomUUID(),
        entry.title,
        payload,
      ),
    );
    syncDatasetPoints();
  } catch (error) {
    if (operationId !== dataOperationId) return;
    dispatchDesigner(
      setDesignerError(
        designerModel,
        errorMessage(error, "Adding dataset layer failed."),
      ),
    );
  } finally {
    addingDatasetLayer = false;
    datasetLayerProgress = null;
    if (dataAbort === abort) dataAbort = null;
    renderDesignerRoot();
  }
}

async function affectedProjectsForClearance(
  level: ClearanceLevel,
): Promise<readonly string[]> {
  if (
    level !== "fetched-data" &&
    level !== "all-local-data"
  ) {
    return [];
  }
  const snapshotIds = dataModel.snapshots.map(
    (snapshot) => snapshot.id,
  );
  const byId = new Map<string, LayerProject>();
  for (const project of [
    designerModel.activeProject,
    designerModel.draftProject,
    designerModel.pendingSaveProject,
  ]) {
    if (project !== null) byId.set(project.id, project);
  }
  const unreadable: string[] = [];
  const catalogue = await loadCatalogue();
  for (const item of catalogue) {
    if (byId.has(item.id)) continue;
    if (item.schemaVersion !== layerProjectSchemaVersion) continue;
    const loaded = await loadProject(item.id);
    if (loaded === null) {
      unreadable.push(
        item.name +
          " (catalogue entry has no stored project)",
      );
      continue;
    }
    const validation = validateLayerProject(loaded);
    if (!validation.ok) {
      unreadable.push(
        item.name +
          " (could not be read: " +
          validation.error +
          ")",
      );
      continue;
    }
    byId.set(validation.project.id, validation.project);
  }
  const projects = [
    ...byId.values(),
    ...designerModel.historyPast,
    ...designerModel.historyFuture,
  ];
  const affected =
    affectedProjectNamesForSnapshots(
      projects,
      snapshotIds,
    );
  return [...new Set([...affected, ...unreadable])];
}

function focusClearanceConfirmation(): void {
  const rootId = designerSurfaceActive()
    ? "designer-root"
    : "data-root";
  const root = document.getElementById(rootId);
  const confirm = root?.querySelector(".data-confirm");
  if (!(confirm instanceof HTMLElement)) return;
  confirm.scrollIntoView({ behavior: "smooth", block: "center" });
  const button = confirm.querySelector(
    '[data-action="data-confirm-clearance"]',
  );
  if (button instanceof HTMLElement) {
    button.focus({ preventScroll: true });
  }
}

async function requestDataClearance(
  level: ClearanceLevel,
): Promise<void> {
  if (dataModel.status !== "idle") return;
  const refreshed = await refreshDataStorage();
  if (!refreshed || dataModel.status !== "idle") return;
  const summary = dataModel.localDataSummary;
  if (
    summary === null ||
    clearanceIsEmpty(level, summary)
  ) {
    dispatchData(
      dataErrorShown(dataModel, [
        "Nothing to clear for this level.",
      ]),
    );
    showToast("Nothing to clear for this level.", "error");
    return;
  }
  try {
    const affected =
      await affectedProjectsForClearance(level);
    if (dataModel.status !== "idle") return;
    dispatchData(
      clearanceRequested(dataModel, level, affected),
    );
    focusClearanceConfirmation();
  } catch (error) {
    dispatchData(
      dataErrorShown(dataModel, [
        "Affected project check failed: " +
          errorMessage(error, "IndexedDB read failed."),
      ]),
    );
    showToast("Affected project check failed.", "error");
  }
}

function cancelDataClearance(): void {
  dispatchData(clearanceCancelled(dataModel));
}

function resetDesignerAfterClearance(
  level: ClearanceLevel,
): void {
  if (
    level !== "designer-projects" &&
    level !== "all-local-data"
  ) {
    return;
  }
  supersedeDesignerShare();
  selectedTooltipId = null;
  if (window.location.hash.startsWith("#design?")) {
    history.replaceState(null, "", "#design");
  }
  const previous = designerModel;
  designerModel = {
    ...initialDesignerModel(),
    storageStatus: previous.storageStatus,
    storagePersisted: previous.storagePersisted,
    storageUsage: null,
    storageQuota: previous.storageQuota,
    runtimeBaseMapStatus:
      previous.runtimeBaseMapStatus,
  };
  renderDesignerRoot();
  syncDatasetPoints();
  void readStorageInfo()
    .then((info) => {
      dispatchDesigner(
        storageInfoLoaded(designerModel, info),
      );
    })
    .catch((error: unknown) => {
      dispatchDesigner(
        setDesignerError(
          designerModel,
          errorMessage(
            error,
            "Storage info read failed.",
          ),
        ),
      );
    });
}

async function confirmDataClearance(): Promise<void> {
  const level = dataModel.pendingClearance;
  if (level === null || dataModel.status !== "idle") {
    return;
  }
  const shareHash =
    designerShareRestoreHash ??
    designerSharePendingHash ??
    designerShareFailedHash;
  supersedeDesignerShare();
  if (shareHash !== null) {
    designerShareFailedHash = shareHash;
    designerShareStatus =
      "Shared project restore was cancelled for data clearance.";
  }
  dispatchData(clearanceStarted(dataModel));
  try {
    if (level === "preview-cache") {
      await clearPreviewCache();
    } else if (level === "fetched-data") {
      await clearFetchedData();
    } else if (level === "designer-projects") {
      await clearDesignerProjects();
    } else {
      await clearAllLocalDataStorage();
    }
    resetDesignerAfterClearance(level);
    const summary = await readLocalDataSummary(
      designerModel.draftProject === null ? 0 : 1,
    );
    dispatchData(
      clearanceSucceeded(dataModel, level, summary),
    );
    await refreshDataStorage();
    showToast(
      level === "preview-cache"
        ? "Preview cache cleared."
        : level === "fetched-data"
          ? "Fetched Snapshots cleared."
          : level === "designer-projects"
            ? "Designer projects cleared."
            : "All local GeoSigma data cleared.",
    );
  } catch (error) {
    const message = errorMessage(error, "Clearance failed.");
    dispatchData(clearanceFailed(dataModel, [message]));
    showToast(message, "error");
  }
}

function loadExploration(
  exploration: DatasetExploration,
): void {
  const validation = validateDatasetExploration(
    dataEntry(),
    exploration,
  );
  if (!validation.ok) {
    dispatchData(
      dataErrorShown(dataModel, validation.errors),
    );
    return;
  }
  void loadDataPreview(validation.value);
}

const filterOperators: readonly DatasetFilterOperator[] =
  [
    "exact",
    "contains",
    "gt",
    "gte",
    "lt",
    "lte",
    "is-null",
    "is-not-null",
  ];

function parsedFilterValue(
  fieldName: string,
  operator: DatasetFilterOperator,
  raw: string,
):
  | { readonly ok: true; readonly value: DatasetFilterValue }
  | { readonly ok: false; readonly error: string } {
  const field = dataEntry().schema.find(
    (item) => item.name === fieldName,
  );
  if (field === undefined) {
    return {
      ok: false,
      error: "Filter field is not in the schema.",
    };
  }
  if (
    operator === "is-null" ||
    operator === "is-not-null"
  ) {
    return { ok: true, value: null };
  }
  const value = raw.trim();
  if (value === "") {
    return {
      ok: false,
      error: "Enter a filter value.",
    };
  }
  if (field.type === "number" || field.type === "integer") {
    const number = Number(value);
    if (
      !Number.isFinite(number) ||
      (field.type === "integer" &&
        !Number.isInteger(number))
    ) {
      return {
        ok: false,
        error:
          "Filter value must be " +
          (field.type === "integer"
            ? "an integer."
            : "a number."),
      };
    }
    return { ok: true, value: number };
  }
  if (field.type === "boolean") {
    if (value === "true") return { ok: true, value: true };
    if (value === "false") {
      return { ok: true, value: false };
    }
    return {
      ok: false,
      error: "Filter value must be true or false.",
    };
  }
  if (field.type === "geometry") {
    return {
      ok: false,
      error: "Geometry fields cannot be filtered here.",
    };
  }
  return { ok: true, value };
}

function addFilterFromForm(): void {
  const fieldElement = document.getElementById(
    "data-filter-field",
  );
  const operatorElement = document.getElementById(
    "data-filter-operator",
  );
  const valueElement = document.getElementById(
    "data-filter-value",
  );
  if (
    !(fieldElement instanceof HTMLSelectElement) ||
    !(operatorElement instanceof HTMLSelectElement) ||
    !(valueElement instanceof HTMLInputElement)
  ) {
    dispatchData(
      dataErrorShown(dataModel, [
        "Filter form is unavailable.",
      ]),
    );
    return;
  }
  const operator = filterOperators.find(
    (item) => item === operatorElement.value,
  );
  if (operator === undefined) {
    dispatchData(
      dataErrorShown(dataModel, [
        "Filter operator is invalid.",
      ]),
    );
    return;
  }
  const parsed = parsedFilterValue(
    fieldElement.value,
    operator,
    valueElement.value,
  );
  if (!parsed.ok) {
    dispatchData(
      dataErrorShown(dataModel, [parsed.error]),
    );
    return;
  }
  loadExploration({
    ...dataModel.exploration,
    filters: [
      ...dataModel.exploration.filters,
      {
        field: fieldElement.value,
        operator,
        value: parsed.value,
      },
    ],
    pageCursor: null,
  });
}

async function copyExplorationLink(): Promise<void> {
  try {
    if (navigator.clipboard === undefined) {
      throw new Error(
        "Clipboard is unavailable. Copy the exploration link manually.",
      );
    }
    await navigator.clipboard.writeText(
      explorationUrl(),
    );
    dispatchData(
      dataNoticeShown(
        dataModel,
        "Exploration link copied.",
      ),
    );
  } catch (error) {
    dispatchData(
      dataErrorShown(dataModel, [
        errorMessage(error, "Copy failed."),
      ]),
    );
    const input = document.getElementById(
      "data-exploration-url",
    );
    if (input instanceof HTMLInputElement) {
      input.focus();
      input.select();
    }
  }
}

function isClearanceLevel(
  value: string | undefined,
): value is ClearanceLevel {
  return clearanceLevels.some((level) => level === value);
}

function handleDataClick(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest("[data-action]");
  if (!(button instanceof HTMLElement)) return;
  switch (button.dataset.action) {
    case "toggle-data-fullscreen": {
      const dataRoot =
        document.getElementById("data-root");
      if (dataRoot !== null) {
        toggleFullscreen(dataRoot);
      }
      break;
    }
    case "data-load-preview":
      loadExploration(dataModel.exploration);
      break;
    case "data-copy-exploration-link":
      void copyExplorationLink();
      break;
    case "data-remove-filter": {
      const index = Number(button.dataset.index);
      if (Number.isInteger(index)) {
        loadExploration(
          withoutDatasetFilter(
            dataModel.exploration,
            index,
          ),
        );
      }
      break;
    }
    case "data-clear-filters":
      loadExploration({
        ...dataModel.exploration,
        filters: [],
        pageCursor: null,
      });
      break;
    case "data-add-filter":
      addFilterFromForm();
      break;
    case "data-facet-value": {
      const field = button.dataset.facetField;
      const valueJson = button.dataset.valueJson;
      if (field === undefined || valueJson === undefined) {
        break;
      }
      let value: unknown;
      try {
        value = JSON.parse(valueJson) as unknown;
      } catch {
        dispatchData(
          dataErrorShown(dataModel, [
            "Facet value is invalid.",
          ]),
        );
        break;
      }
      if (
        value !== null &&
        typeof value !== "string" &&
        typeof value !== "number" &&
        typeof value !== "boolean"
      ) {
        dispatchData(
          dataErrorShown(dataModel, [
            "Facet value is invalid.",
          ]),
        );
        break;
      }
      const existingIndex =
        dataModel.exploration.filters.findIndex(
          (filter) =>
            filter.field === field &&
            (filter.operator === "exact" ||
              filter.operator === "is-null") &&
            filter.value === value,
        );
      loadExploration(
        existingIndex >= 0
          ? withoutDatasetFilter(
              dataModel.exploration,
              existingIndex,
            )
          : withFacetFilter(
              dataModel.exploration,
              field,
              value,
            ),
      );
      break;
    }
    case "data-sort": {
      const field = button.dataset.fieldName;
      if (field !== undefined) {
        loadExploration(
          toggleDatasetSort(
            dataModel.exploration,
            field,
          ),
        );
      }
      break;
    }
    case "data-first-page":
      loadExploration(
        withPageCursor(dataModel.exploration, null),
      );
      break;
    case "data-next-page": {
      const cursor = dataModel.preview?.nextPageCursor;
      if (cursor === null || cursor === undefined) {
        dispatchData(
          dataErrorShown(dataModel, [
            "There is no next page.",
          ]),
        );
      } else {
        loadExploration(
          withPageCursor(dataModel.exploration, cursor),
        );
      }
      break;
    }
    case "data-pin-full":
      void pinData("full");
      break;
    case "data-pin-filtered":
      void pinData("filtered");
      break;
    case "data-request-clearance":
      if (isClearanceLevel(button.dataset.level)) {
        void requestDataClearance(button.dataset.level);
      }
      break;
    case "data-confirm-clearance":
      void confirmDataClearance();
      break;
    case "data-cancel-clearance":
      cancelDataClearance();
      break;
    default:
      break;
  }
}

function selectCatalogEntry(
  entry: CatalogEntry,
  exploration: DatasetExploration,
): boolean {
  if (
    dataModel.status === "pinning" ||
    dataModel.status === "clearing"
  ) {
    return false;
  }
  dataOperationId += 1;
  dataAbort?.abort();
  dataAbort = null;
  dispatchData(
    catalogEntrySelected(
      dataModel,
      entry.catalogEntryId,
      exploration,
    ),
  );
  return true;
}

function handleCatalogSelection(
  catalogEntryId: string,
): void {
  const entry = catalogEntryById(catalogEntryId);
  if (entry === null) {
    dispatchData(
      dataErrorShown(dataModel, [
        "Unknown Dataset: " + catalogEntryId,
      ]),
    );
    return;
  }
  if (
    entry.catalogEntryId === dataModel.catalogEntryId
  ) {
    return;
  }
  if (
    !selectCatalogEntry(
      entry,
      defaultExploration(entry),
    )
  ) {
    dispatchData(dataModel);
    return;
  }
  void loadDataPreview(dataModel.exploration);
}

function handleDataChange(event: Event): void {
  const target = event.target;
  if (
    target instanceof HTMLSelectElement &&
    target.dataset.field === "data-catalog-entry"
  ) {
    handleCatalogSelection(target.value);
    return;
  }
  if (!(target instanceof HTMLInputElement)) return;
  if (target.dataset.field !== "data-facet-field") {
    return;
  }
  const field = target.dataset.facetField;
  if (field === undefined) return;
  loadExploration(
    target.checked
      ? withFacetField(dataModel.exploration, field)
      : withoutFacetField(dataModel.exploration, field),
  );
}

function wireData(): void {
  for (const id of ["data-root", "designer-root"]) {
    const root = document.getElementById(id);
    if (root === null) continue;
    root.addEventListener("click", handleDataClick);
    root.addEventListener("change", handleDataChange);
  }
}

function handleDataHashChange(): void {
  const parsed = parseDataHash(window.location.hash);
  if (parsed === null) return;
  document
    .getElementById("data")
    ?.scrollIntoView();
  if (
    dataModel.status === "pinning" ||
    dataModel.status === "clearing"
  ) {
    return;
  }
  if (parsed.error !== null) {
    if (
      parsed.entry.catalogEntryId !==
        dataModel.catalogEntryId &&
      !selectCatalogEntry(
        parsed.entry,
        parsed.exploration,
      )
    ) {
      return;
    }
    dispatchData(
      dataErrorShown(dataModel, [parsed.error]),
    );
    return;
  }
  const sameEntry =
    parsed.entry.catalogEntryId ===
    dataModel.catalogEntryId;
  const sameExploration =
    encodeDatasetExploration(parsed.exploration) ===
    encodeDatasetExploration(dataModel.exploration);
  if (
    sameEntry &&
    sameExploration &&
    (dataModel.preview !== null ||
      dataModel.status !== "idle")
  ) {
    return;
  }
  if (
    !sameEntry &&
    !selectCatalogEntry(
      parsed.entry,
      parsed.exploration,
    )
  ) {
    return;
  }
  void loadDataPreview(parsed.exploration);
}

async function initializeData(): Promise<void> {
  await refreshDataStorage();
  if (initialData.error === null) {
    handleDataHashChange();
  }
}

let designerModel: DesignerModel =
  initialDesignerModel();
let addingDatasetLayer = false;
let datasetLayerProgress: string | null = null;
let designerShareStatus: string | null = null;
let designerShareRestoreAbort: AbortController | null = null;
let designerShareRestoreHash: string | null = null;
let designerSharePendingProject: LayerProject | null = null;
let designerSharePendingHash: string | null = null;
let designerSharePendingStatus: string | null = null;
let designerSharePendingFailed = false;
let designerShareFailedHash: string | null = null;
let designerProjectLoadOperationId = 0;
let storageWarningDismissed = false;
let projectCatalogStatus:
  | "loading"
  | "ready"
  | "error" = "loading";
let projectCatalogIndex: ProjectCatalogIndex | null =
  null;
let projectCatalogError: string | null = null;
let projectCatalogNotice: string | null = null;
let projectCatalogOpeningEntryId: string | null = null;
let projectCatalogOpeningStatus: string | null = null;
let projectCatalogLoadOperationId = 0;

function designerProject() {
  return (
    designerModel.draftProject ??
    designerModel.activeProject
  );
}

function designerShareHash(): string {
  const project = designerProject();
  if (project === null) return "#design";
  return (
    "#design?" +
    shareParamsForProject(project).toString()
  );
}

function clearDesignerSharePending(): void {
  designerSharePendingProject = null;
  designerSharePendingHash = null;
  designerSharePendingStatus = null;
  designerSharePendingFailed = false;
}

function cancelDesignerShareFetch(): void {
  designerShareRestoreAbort?.abort();
  designerShareRestoreAbort = null;
  designerShareRestoreHash = null;
}

function clearDesignerShareRestoreState(): void {
  cancelDesignerShareFetch();
  clearDesignerSharePending();
  designerShareFailedHash = null;
}

function supersedeDesignerShare(): void {
  designerProjectLoadOperationId += 1;
  clearDesignerShareRestoreState();
  designerShareStatus = null;
}

function loadSharedDesignerProject(
  project: LayerProject,
  hash: string,
  status: string | null,
  failed: boolean,
): void {
  designerShareFailedHash = failed ? hash : null;
  if (designerModel.draftProject !== null) {
    designerSharePendingProject = project;
    designerSharePendingHash = hash;
    designerSharePendingStatus = status;
    designerSharePendingFailed = failed;
    designerShareStatus = [
      status,
      "Save or discard the current draft to open " +
        "the shared project.",
    ]
      .filter((item) => item !== null)
      .join(" ");
    dispatchDesigner(projectLoaded(designerModel, project));
    return;
  }
  clearDesignerSharePending();
  designerShareStatus = status;
  const preserveSelection =
    designerProject()?.id === project.id;
  const selectedLayerId = preserveSelection
    ? designerModel.selectedLayerId
    : null;
  const previewMode = preserveSelection
    ? designerModel.previewMode
    : false;
  dispatchDesigner(projectLoaded(designerModel, project));
  if (designerModel.activeProject?.id !== project.id) {
    return;
  }
  if (
    preserveSelection &&
    designerModel.selectedLayerId !== selectedLayerId &&
    (selectedLayerId === null ||
      project.layers.some(
        (layer) => layer.id === selectedLayerId,
      ))
  ) {
    dispatchDesigner(
      selectLayer(designerModel, selectedLayerId),
    );
  }
  if (previewMode && !designerModel.previewMode) {
    dispatchDesigner(setPreviewMode(designerModel, true));
  }
  syncDatasetPoints();
}

function resumePendingDesignerShare(): void {
  const project = designerSharePendingProject;
  const hash = designerSharePendingHash;
  if (
    project === null ||
    hash === null ||
    designerModel.draftProject !== null ||
    window.location.hash !== hash
  ) {
    return;
  }
  const status = designerSharePendingStatus;
  const failed = designerSharePendingFailed;
  clearDesignerSharePending();
  loadSharedDesignerProject(project, hash, status, failed);
}

function syncDesignerShareUrl(): void {
  if (!designerSurfaceActive()) return;
  const current = window.location.hash;
  if (
    current === designerShareRestoreHash ||
    current === designerSharePendingHash ||
    current === designerShareFailedHash
  ) {
    return;
  }
  if (current.startsWith("#design?")) {
    const incomingId = new URLSearchParams(
      current.slice("#design?".length),
    ).get("projectId");
    if (incomingId !== designerProject()?.id) return;
  }
  const hash = designerShareHash();
  if (window.location.hash !== hash) {
    history.replaceState(null, "", hash);
  }
}

function showToast(
  message: string,
  kind: "success" | "error" = "success",
): void {
  document.querySelector(".geosigma-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "geosigma-toast geosigma-toast-" + kind;
  toast.setAttribute("role", kind === "error" ? "alert" : "status");
  toast.setAttribute(
    "aria-live",
    kind === "error" ? "assertive" : "polite",
  );
  const icon = document.createElement("span");
  icon.className = "geosigma-toast-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = kind === "error" ? "!" : "✓";
  const text = document.createElement("span");
  text.textContent = message;
  toast.append(icon, text);
  (document.fullscreenElement ?? document.body).append(toast);
  toast.addEventListener("animationend", () => toast.remove(), {
    once: true,
  });
}

async function copyTextToClipboard(
  text: string,
): Promise<boolean> {
  try {
    if (navigator.clipboard !== undefined) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea copy path.
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  (document.fullscreenElement ?? document.body).append(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  let copied: boolean;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

async function copyDesignerShareLink(): Promise<void> {
  const project = designerProject();
  if (project === null) {
    designerShareStatus =
      "Open or create a project before copying a share link.";
    renderDesignerRoot();
    showToast(designerShareStatus, "error");
    return;
  }
  syncDesignerShareUrl();
  const url =
    window.location.origin +
    window.location.pathname +
    designerShareHash();
  const copied = await copyTextToClipboard(url);
  designerShareStatus = copied
    ? null
    : "Copy failed. The share URL is in the address bar.";
  renderDesignerRoot();
  showToast(
    copied ? "Share link copied." : "Copy failed. The share URL is in the address bar.",
    copied ? "success" : "error",
  );
}

type DesignerProjectRestoreOptions = {
  readonly kind: "shared" | "import" | "catalog";
  readonly hash: string;
};

type DesignerProjectRestoreResult =
  | {
      readonly ok: true;
      readonly projectId: string;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

async function restoreDesignerProject(
  restore: SharedProjectRestore,
  options: DesignerProjectRestoreOptions,
): Promise<DesignerProjectRestoreResult> {
  const abort = new AbortController();
  const operationId = ++designerProjectLoadOperationId;
  designerShareRestoreAbort = abort;
  designerShareRestoreHash = options.hash;
  designerShareFailedHash = null;
  const total = restore.datasetLayers.length;
  const layerKind =
    options.kind === "shared"
      ? "shared"
      : options.kind === "catalog"
        ? "catalog"
        : "imported";
  designerShareStatus =
    total === 0 && options.kind === "catalog"
      ? "Opening catalog project..."
      : "Restoring " + String(total) + " " + layerKind +
        " dataset layer" +
        (total === 1 ? "" : "s") + "...";
  renderDesignerRoot();
  const restoreByLayerId = new Map(
    restore.datasetLayers.map(
      (item) => [item.layerId, item] as const,
    ),
  );
  const restoreIsCurrent = (): boolean =>
    !abort.signal.aborted &&
    designerShareRestoreAbort === abort &&
    designerShareRestoreHash === options.hash &&
    designerProjectLoadOperationId === operationId &&
    window.location.hash === options.hash;
  const layers: LayerProject["layers"][number][] = [];
  const failures: string[] = [];
  const changed: string[] = [];
  let restoredCount = 0;
  for (const layer of restore.project.layers) {
    const datasetRestore =
      restoreByLayerId.get(layer.id);
    if (
      datasetRestore === undefined ||
      !isDatasetLayer(layer)
    ) {
      layers.push(layer);
      continue;
    }
    if (!restoreIsCurrent()) {
      return {
        ok: false,
        error: "Project restore was cancelled.",
      };
    }
    const entry = catalogEntryById(
      layer.payload.source.catalogEntryId,
    );
    if (entry === null) {
      failures.push(
        layer.name +
          ": Dataset Catalog entry is no longer available.",
      );
      layers.push(layer);
      continue;
    }
    const position = restoredCount + failures.length + 1;
    designerShareStatus =
      "Restoring " + layer.name + " (" +
      String(position) + " of " + String(total) + ")...";
    renderDesignerRoot();
    let result: Awaited<ReturnType<typeof fetchDatasetPinRows>>;
    try {
      result = await fetchDatasetPinRows(
        entry,
        layer.payload.source.exploration.filters,
        {
          fetch: browserFetch,
          signal: abort.signal,
          onProgress: (progress) => {
            if (!restoreIsCurrent()) return;
            designerShareStatus =
              "Restoring " + layer.name + ": " +
              progressLabel(progress);
            renderDesignerRoot();
          },
        },
      );
    } catch (error) {
      if (!restoreIsCurrent()) {
        return {
          ok: false,
          error: "Project restore was cancelled.",
        };
      }
      failures.push(
        layer.name + ": " +
          errorMessage(
            error,
            "Dataset restore failed.",
          ),
      );
      layers.push(layer);
      continue;
    }
    if (!restoreIsCurrent()) {
      return {
        ok: false,
        error: "Project restore was cancelled.",
      };
    }
    if (!result.ok) {
      failures.push(
        layer.name + ": " + result.errors.join(" "),
      );
      layers.push(layer);
      continue;
    }
    designerShareStatus =
      "Validating " + layer.name + "...";
    renderDesignerRoot();
    const validation = validateDatasetRows(
      entry,
      result.value.rows,
    );
    if (!validation.ok) {
      failures.push(
        layer.name + ": " +
          validation.errors.join(" "),
      );
      layers.push(layer);
      continue;
    }
    const fields = entry.schema.map(
      (field) => field.name,
    );
    const points = validation.points.flatMap(
      (point, index) => {
        const row = validation.rows[index];
        return row === undefined
          ? []
          : [
              {
                longitude: point.longitude,
                latitude: point.latitude,
                row,
              },
            ];
      },
    );
    const payload: DatasetLayerPayload = {
      source: {
        catalogEntryId: entry.catalogEntryId,
        title: entry.title,
        provider: entry.provider,
        exploration:
          layer.payload.source.exploration,
        representedRowCount: result.value.rowCount,
        totalRowCount:
          layer.payload.source.totalRowCount,
        fetchedAt: result.value.fetchedAt,
      },
      fields,
      points,
      presentation:
        presentationForRestoredDatasetLayer(
          datasetRestore.presentation,
          fields,
          points.length,
        ),
    };
    layers.push({ ...layer, payload });
    restoredCount += 1;
    if (points.length !== datasetRestore.pointCount) {
      changed.push(
        layer.name + " now has " +
          points.length.toLocaleString() +
          " points instead of " +
          datasetRestore.pointCount.toLocaleString() +
          ".",
      );
    }
  }
  if (!restoreIsCurrent()) {
    return {
      ok: false,
      error: "Project restore was cancelled.",
    };
  }
  designerShareRestoreAbort = null;
  designerShareRestoreHash = null;
  if (
    options.kind === "import" ||
    options.kind === "catalog"
  ) {
    if (failures.length > 0) {
      designerShareStatus = null;
      const error =
        (options.kind === "catalog"
          ? "Catalog project was not stored. "
          : "Imported project was not stored. ") +
        failures.join(" ");
      if (options.kind === "import") {
        dispatchDesigner(
          setDesignerError(designerModel, error),
        );
      }
      return { ok: false, error };
    }
    const importedProjectId = crypto.randomUUID();
    const result = importProject(
      designerModel,
      { ...restore.project, layers },
      importedProjectId,
      nowIso(),
    );
    if (result.model.error !== null) {
      designerShareStatus = null;
      if (options.kind === "import") {
        dispatchDesigner(result);
      }
      return {
        ok: false,
        error: result.model.error,
      };
    }
    designerShareStatus =
      changed.length > 0 ? changed.join(" ") : null;
    if (options.kind === "catalog") {
      await dispatchDesigner(result);
      syncDatasetPoints();
      if (designerModel.error !== null) {
        designerShareStatus = null;
        return {
          ok: false,
          error: designerModel.error,
        };
      }
      return {
        ok: true,
        projectId: importedProjectId,
      };
    }
    dispatchDesigner(result);
    syncDatasetPoints();
    return {
      ok: true,
      projectId: importedProjectId,
    };
  }
  const statusParts: string[] = [];
  if (failures.length > 0) {
    statusParts.push(
      "Restored " + String(restoredCount) +
        " of " + String(total) +
        " shared dataset layers. " +
        failures.join(" "),
    );
  }
  statusParts.push(...changed);
  loadSharedDesignerProject(
    { ...restore.project, layers },
    options.hash,
    statusParts.length === 0
      ? null
      : statusParts.join(" "),
    failures.length > 0,
  );
  return { ok: true, projectId: restore.project.id };
}

function handleDesignerShareHash(): boolean {
  const hash = window.location.hash;
  if (!hash.startsWith("#design?")) {
    if (
      designerShareRestoreHash !== null ||
      designerSharePendingHash !== null ||
      designerShareFailedHash !== null
    ) {
      designerProjectLoadOperationId += 1;
      clearDesignerShareRestoreState();
      designerShareStatus = null;
    }
    return false;
  }
  if (
    hash === designerShareRestoreHash ||
    hash === designerSharePendingHash
  ) {
    return true;
  }
  if (hash === designerShareHash()) {
    designerProjectLoadOperationId += 1;
    clearDesignerShareRestoreState();
    designerShareStatus = null;
    return true;
  }
  const params = new URLSearchParams(
    hash.slice("#design?".length),
  );
  const restore =
    sharedProjectRestoreFromParams(params);
  if (restore === null) {
    designerProjectLoadOperationId += 1;
    cancelDesignerShareFetch();
    clearDesignerSharePending();
    designerShareFailedHash = hash;
    designerShareStatus =
      "Shared project link could not be read.";
    return true;
  }
  cancelDesignerShareFetch();
  clearDesignerSharePending();
  designerShareFailedHash = null;
  if (restore.datasetLayers.length === 0) {
    designerProjectLoadOperationId += 1;
    loadSharedDesignerProject(
      restore.project,
      hash,
      null,
      false,
    );
    return true;
  }
  void restoreDesignerProject(restore, {
    kind: "shared",
    hash,
  });
  return true;
}

function designerDatasetItem(
  project: LayerProject | null,
  layer: LayerProject["layers"][number],
) {
  if (!isDatasetLayer(layer)) return null;
  const payload = layer.payload;
  const presentation = payload.presentation;
  return {
    sourceTitle: payload.source.title,
    representedRowCount:
      payload.source.representedRowCount,
    totalRowCount: payload.source.totalRowCount,
    pointCount: payload.points.length,
    fields: payload.fields,
    syncEnabled:
      project === null
        ? true
        : datasetSourceSyncEnabled(
            project,
            payload.source.catalogEntryId,
          ),
    color: presentation.color,
    tooltipsEnabled: presentation.tooltipsEnabled,
    tooltipFields: presentation.tooltipFields,
    clusteringEnabled:
      presentation.clusteringEnabled,
    clusterMethod: presentation.clusterMethod,
    automaticClusterCount:
      presentation.automaticClusterCount,
    clusterCount: effectiveClusterCount(presentation),
    clusterCountOverride:
      presentation.clusterCountOverride,
    clusterVisualScale:
      presentation.clusterVisualScale,
  };
}

function designerViewModel(): DesignerViewModel {
  const project = designerProject();
  const layers: DesignerLayerItem[] =
    project?.layers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      kind: layer.kind,
      visible: layer.visible,
      opacity: layer.opacity,
      selected: layer.id === designerModel.selectedLayerId,
      supported: isDatasetLayer(layer),
      dataset: designerDatasetItem(project, layer),
    })) ?? []
  const preview = dataModel.preview;
  const previewEntry =
    preview === null
      ? null
      : catalogEntryById(preview.catalogEntryId);
  const restoringSharedDataset =
    designerShareRestoreAbort !== null;
  const canAddDatasetLayer =
    project !== null &&
    !addingDatasetLayer &&
    !restoringSharedDataset &&
    preview !== null &&
    previewEntry !== null &&
    preview.filteredPinBlocker === null &&
    dataModel.status === "idle";
  const datasetCatalogLabel =
    restoringSharedDataset
      ? "Restoring shared dataset layers."
      : addingDatasetLayer && datasetLayerProgress !== null
        ? datasetLayerProgress
        : project === null
          ? "Create or open a project before adding a layer."
          : preview === null || previewEntry === null
            ? "Load a Dataset Catalog preview to add represented rows."
            : preview.filteredPinBlocker ??
              previewEntry.title +
                ": " +
                preview.filteredRowCount.toLocaleString() +
                " represented rows";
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
    draft: designerModel.draftProject !== null,
    canUndo: designerModel.historyPast.length > 0,
    canRedo: designerModel.historyFuture.length > 0,
    previewMode: designerModel.previewMode,
    layers,
    storageStatus: designerModel.storageStatus,
    storagePersisted: designerModel.storagePersisted,
    storageUsage: designerModel.storageUsage,
    storageQuota: designerModel.storageQuota,
    storageHtml: renderDataStorage(dataViewModel()),
    warnings: designerModel.warnings,
    error: designerModel.error,
    prompt: designerModel.prompt,
    canAddDatasetLayer,
    addingDatasetLayer,
    datasetCatalogLabel,
    shareStatus: designerShareStatus,
    storageWarningDismissed,
  };
}

function designerSurfaceActive(): boolean {
  const hash = window.location.hash;
  return hash === "#design" || hash.startsWith("#design?");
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
  syncDesignerShareUrl();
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
  renderDatasetTooltip();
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
  let loadOperationId: number | null = null;
  try {
    if (effect.type === "store-project") {
      await executeStoreEffect(effect);
      dispatchDesigner(
        projectStored(designerModel, effect.project.id),
      );
      return;
    }
    if (effect.type === "load-project") {
      supersedeDesignerShare();
      loadOperationId = designerProjectLoadOperationId;
      renderDesignerRoot();
      const loaded = await loadProject(effect.projectId);
      if (
        loadOperationId !==
        designerProjectLoadOperationId
      ) {
        return;
      }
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
      syncDatasetPoints();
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
    if (
      loadOperationId !== null &&
      loadOperationId !==
        designerProjectLoadOperationId
    ) {
      return;
    }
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
): Promise<void> {
  const previous = designerModel;
  designerModel = next.model;
  const previousProject =
    previous.draftProject ?? previous.activeProject;
  const nextProject =
    next.model.draftProject ??
    next.model.activeProject;
  if (
    designerShareFailedHash !== null &&
    previousProject !== null &&
    nextProject !== null &&
    previousProject.id === nextProject.id &&
    previousProject !== nextProject &&
    (next.model.draftProject !== null ||
      previous.draftProject !== null)
  ) {
    designerShareFailedHash = null;
    if (
      designerSharePendingProject === null &&
      designerShareRestoreAbort === null
    ) {
      designerShareStatus = null;
    }
  }
  renderDesignerRoot();
  const effectPromises = next.effects.map((effect) =>
    executeDesignerEffect(effect),
  );
  if (
    (previous.draftProject === null) !==
      (next.model.draftProject === null) ||
    previous.catalogue !== next.model.catalogue
  ) {
    void refreshDataStorage();
  }
  if (
    previous.draftProject !== null &&
    next.model.draftProject === null
  ) {
    const pendingBefore =
      designerSharePendingProject;
    resumePendingDesignerShare();
    if (
      pendingBefore === null ||
      designerSharePendingProject !== null
    ) {
      syncDatasetPoints();
    }
  }
  return Promise.all(effectPromises).then(
    () => undefined,
  );
}

function renderProjectCatalogRoot(): void {
  const root = document.getElementById(
    "project-catalog-root",
  );
  if (root === null) return;
  root.innerHTML = renderProjectCatalog({
    status: projectCatalogStatus,
    description: projectCatalogIndex?.description ?? "",
    entries:
      projectCatalogIndex?.projects.map((entry) => ({
        id: entry.id,
        name: entry.project.name,
        description: entry.description,
        tags: entry.tags,
        layerCount: entry.summary.layerCount,
        datasetLayerCount:
          entry.summary.datasetLayerCount,
        totalPointCount: entry.summary.totalPointCount,
        layerNames: entry.summary.layerNames,
        updatedAt: entry.project.updatedAt,
        available: entry.available,
        unavailableReason: entry.unavailableReason,
      })) ?? [],
    skippedCount: projectCatalogIndex?.skippedCount ?? 0,
    error: projectCatalogError,
    notice: projectCatalogNotice,
    openingEntryId: projectCatalogOpeningEntryId,
    openingStatus: projectCatalogOpeningStatus,
  });
}

async function loadProjectCatalog(): Promise<void> {
  const operationId = ++projectCatalogLoadOperationId;
  projectCatalogStatus = "loading";
  projectCatalogError = null;
  renderProjectCatalogRoot();
  const result = await fetchProjectCatalogIndex({
    fetch: browserFetch,
  });
  if (operationId !== projectCatalogLoadOperationId) {
    return;
  }
  if (result.ok) {
    projectCatalogIndex = result.value;
    projectCatalogStatus = "ready";
    projectCatalogError = null;
  } else {
    projectCatalogIndex = null;
    projectCatalogStatus = "error";
    projectCatalogError = result.error;
  }
  renderProjectCatalogRoot();
}

async function openProjectCatalogEntry(
  entry: ProjectCatalogEntry,
): Promise<void> {
  if (
    projectCatalogOpeningEntryId !== null ||
    !entry.available
  ) {
    return;
  }
  if (designerModel.draftProject !== null) {
    projectCatalogNotice =
      "Save or discard the current draft in Designer " +
      "before opening a catalog project.";
    renderProjectCatalogRoot();
    return;
  }
  const hashAtStart = window.location.hash;
  projectCatalogOpeningEntryId = entry.id;
  projectCatalogOpeningStatus =
    "Fetching and verifying " +
    entry.project.name +
    "...";
  projectCatalogNotice = null;
  renderProjectCatalogRoot();
  const fetched = await fetchProjectCatalogRestore(
    entry,
    { fetch: browserFetch },
  );
  const currentHash = window.location.hash;
  const hashChanged =
    currentHash !== hashAtStart &&
    !(hashAtStart === "" && currentHash === "#projects");
  if (hashChanged) {
    projectCatalogOpeningEntryId = null;
    projectCatalogOpeningStatus = null;
    projectCatalogNotice =
      "Opening " + entry.project.name + " was cancelled.";
    renderProjectCatalogRoot();
    return;
  }
  if (!fetched.ok) {
    projectCatalogOpeningEntryId = null;
    projectCatalogOpeningStatus = null;
    projectCatalogNotice = fetched.error;
    renderProjectCatalogRoot();
    return;
  }
  if (designerModel.draftProject !== null) {
    projectCatalogOpeningEntryId = null;
    projectCatalogOpeningStatus = null;
    projectCatalogNotice =
      "Save or discard the current draft in Designer " +
      "before opening a catalog project.";
    renderProjectCatalogRoot();
    return;
  }
  supersedeDesignerShare();
  projectCatalogOpeningStatus =
    fetched.value.datasetLayers.length > 0
      ? "Restoring " +
        String(fetched.value.datasetLayers.length) +
        " dataset layer" +
        (fetched.value.datasetLayers.length === 1
          ? ""
          : "s") +
        " for " +
        entry.project.name +
        "..."
      : "Opening " + entry.project.name + " in Designer...";
  renderProjectCatalogRoot();
  const restored = await restoreDesignerProject(
    fetched.value,
    { kind: "catalog", hash: currentHash },
  );
  if (!restored.ok) {
    projectCatalogOpeningEntryId = null;
    projectCatalogOpeningStatus = null;
    projectCatalogNotice = restored.error;
    renderProjectCatalogRoot();
    return;
  }
  if (designerModel.draftProject !== null) {
    projectCatalogOpeningEntryId = null;
    projectCatalogOpeningStatus = null;
    projectCatalogNotice =
      "Catalog project was imported. Save or discard " +
      "the current draft, then select it in Designer.";
    renderProjectCatalogRoot();
    return;
  }
  projectCatalogOpeningStatus =
    "Opening " + entry.project.name + " in Designer...";
  renderProjectCatalogRoot();
  const restoreStatus = designerShareStatus;
  await dispatchDesigner(
    requestActivateProject(
      designerModel,
      restored.projectId,
    ),
  );
  if (
    designerModel.activeProject?.id !== restored.projectId
  ) {
    projectCatalogOpeningEntryId = null;
    projectCatalogOpeningStatus = null;
    projectCatalogNotice =
      designerModel.error ??
      "Catalog project was imported but could not be opened.";
    renderProjectCatalogRoot();
    return;
  }
  designerShareStatus = restoreStatus;
  projectCatalogOpeningEntryId = null;
  projectCatalogOpeningStatus = null;
  projectCatalogNotice = null;
  renderProjectCatalogRoot();
  window.location.hash = "#design";
  renderDesignerRoot();
}

function wireProjectCatalog(): void {
  const root = document.getElementById(
    "project-catalog-root",
  );
  if (root === null) return;
  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const button = target.closest("[data-action]");
    if (!(button instanceof HTMLElement)) return;
    if (button.dataset.action === "retry-project-catalog") {
      projectCatalogNotice = null;
      void loadProjectCatalog();
      return;
    }
    if (button.dataset.action !== "open-catalog-project") {
      return;
    }
    const entry = projectCatalogIndex?.projects.find(
      (item) => item.id === button.dataset.id,
    );
    if (entry !== undefined) {
      void openProjectCatalogEntry(entry);
    }
  });
}

function nowIso(): string {
  return new Date().toISOString();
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
      const pressed = button.getAttribute("aria-pressed") === "true";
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
        supersedeDesignerShare();
        dispatchDesigner(
          createProject(designerModel, {
            id: crypto.randomUUID(),
            name,
            now: nowIso(),
          }),
        );
        syncDatasetPoints();
        break;
      }
      case "open-project":
        if (id) {
          supersedeDesignerShare();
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
      case "add-dataset-layer":
        void addDatasetLayerFromCatalog();
        break;
      case "share-project":
        void copyDesignerShareLink();
        break;
      case "set-dataset-color":
        if (id && button.dataset.color) {
          dispatchDesigner(
            setDatasetLayerColor(
              designerModel,
              id,
              button.dataset.color,
            ),
          );
          syncDatasetPoints();
        }
        break;
      case "toggle-tooltips":
        if (id) {
          dispatchDesigner(
            setDatasetLayerTooltipsEnabled(
              designerModel,
              id,
              !pressed,
            ),
          );
          syncDatasetPoints();
        }
        break;
      case "toggle-clustering":
        if (id) {
          dispatchDesigner(
            setDatasetLayerClusteringEnabled(
              designerModel,
              id,
              !pressed,
            ),
          );
          syncDatasetPoints();
        }
        break;
      case "cluster-count-down":
      case "cluster-count-up":
        if (id) {
          dispatchDesigner(
            adjustDatasetLayerClusterCount(
              designerModel,
              id,
              action === "cluster-count-up" ? 1 : -1,
            ),
          );
          syncDatasetPoints();
        }
        break;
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
      case "dismiss-storage-warning":
        storageWarningDismissed = true;
        renderDesignerRoot();
        break;
      case "toggle-designer-fullscreen": {
        const app = document.getElementById(
          "designer-root",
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
      syncDatasetPoints();
    }
      if (field === "dataset-color" && id) {
        dispatchDesigner(
          setDatasetLayerColor(designerModel, id, target.value),
        );
        syncDatasetPoints();
      }
      if (field === "cluster-visual-scale" && id) {
        dispatchDesigner(
          setDatasetLayerClusterVisualScale(
            designerModel,
            id,
            Number(target.value),
          ),
        );
        syncDatasetPoints();
      }
  });
  root.addEventListener("focusout", (event) => {
    const target = event.target;
      if (
        target instanceof HTMLElement &&
        [
          "layer-name",
          "layer-opacity",
          "dataset-color",
          "dataset-color-hex",
          "cluster-visual-scale",
        ].includes(target.dataset.field ?? "")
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
      if (field === "dataset-color-hex" && id) {
        dispatchDesigner(
          setDatasetLayerColor(designerModel, id, target.value),
        );
        syncDatasetPoints();
      }
      if (field === "dataset-sync" && id) {
        dispatchDesigner(
          setDatasetLayerSyncEnabled(
            designerModel,
            id,
            target.checked,
          ),
        );
        syncDatasetPoints();
      }
      if (field === "tooltip-field" && id) {
        const name = target.dataset.fieldName;
        if (name) {
          dispatchDesigner(
            setDatasetLayerTooltipField(
              designerModel,
              id,
              name,
              target.checked,
            ),
          );
          syncDatasetPoints();
        }
      }
      if (field === "preview-mode") {
        dispatchDesigner(
          setPreviewMode(designerModel, target.checked),
        );
        syncDatasetPoints();
      }
      if (field === "import-project") {
        const file = target.files?.[0];
        if (file !== undefined) {
          void file
            .text()
            .then((text) => {
              const imported = parseProjectJson(text);
              const artifact =
                parseProjectExportArtifact(imported);
              supersedeDesignerShare();
              if (artifact === null) {
                dispatchDesigner(
                  importProject(
                    designerModel,
                    imported,
                    crypto.randomUUID(),
                    nowIso(),
                  ),
                );
                syncDatasetPoints();
                return;
              }
              if (!artifact.ok) {
                dispatchDesigner(
                  setDesignerError(
                    designerModel,
                    artifact.error,
                  ),
                );
                return;
              }
              if (
                artifact.restore.datasetLayers.length === 0
              ) {
                dispatchDesigner(
                  importProject(
                    designerModel,
                    artifact.restore.project,
                    crypto.randomUUID(),
                    nowIso(),
                  ),
                );
                syncDatasetPoints();
                return;
              }
              void restoreDesignerProject(
                artifact.restore,
                {
                  kind: "import",
                  hash: window.location.hash,
                },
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
      const id = target.dataset.id;
      if (field === "cluster-method" && id) {
        const method = target.value;
        if (method === "elbow" || method === "silhouette") {
          dispatchDesigner(
            setDatasetLayerClusterMethod(
              designerModel,
              id,
              method,
            ),
          );
          syncDatasetPoints();
        }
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
    handleDesignerShareHash();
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
renderDataRoot();
renderDesignerRoot();
renderProjectCatalogRoot();
wireData();
wireDesigner();
wireProjectCatalog();
void loadProjectCatalog();
if (
  explorationQueryFromHash(window.location.hash) !==
  null
) {
  document.getElementById("data")?.scrollIntoView();
}
surfaceFsm.subscribe(() => {
  applySurfaceState();
});
wireFullscreen();
syncFullscreen();
syncGlobeSurface();
wireSurfaceInput();
window.addEventListener("hashchange", () => {
  handleDesignerShareHash();
  renderDesignerRoot();
  syncGlobeSurface();
  handleDataHashChange();
});
void initializeDesigner();
void initializeData();
fsm.subscribe((state) => {
  updateShellState(state);
});
void startGlobe();
