export type DesignerCatalogueItem = {
  readonly id: string;
  readonly name: string;
  readonly updatedAt: string;
  readonly sourceProjectId?: string;
  readonly active: boolean;
  readonly draft?: boolean;
};

export type DesignerRuleItem = {
  readonly id: string;
  readonly action: string;
  readonly text: string;
};

export type DesignerLayerItem = {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly visible: boolean;
  readonly opacity: number;
  readonly selected: boolean;
  readonly supported: boolean;
  readonly rules: readonly DesignerRuleItem[];
};

export type DesignerViewModel = {
  readonly catalogue: readonly DesignerCatalogueItem[];
  readonly projectName: string | null;
  readonly baseMapKind: string;
  readonly baseMapStyle: string;
  readonly draft: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly previewMode: boolean;
  readonly layers: readonly DesignerLayerItem[];
  readonly storageStatus: string;
  readonly storagePersisted: boolean | null;
  readonly storageUsage: number | null;
  readonly storageQuota: number | null;
  readonly warnings: readonly string[];
  readonly error: string | null;
  readonly prompt: string | null;
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatBytes(value: number | null): string {
  if (value === null) return "unknown";
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) {
    return (value / 1024).toFixed(1) + " KB";
  }
  return (value / (1024 * 1024)).toFixed(1) + " MB";
}

function formatCatalogueDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function catalogueHtml(vm: DesignerViewModel): string {
  if (vm.catalogue.length === 0) {
    return '<p class="designer-empty">No saved projects.</p>';
  }
  return (
    '<ul class="designer-list">' +
    vm.catalogue
      .map(
        (item) =>
          "<li>" +
          '<button type="button" data-action="open-project" data-id="' +
          escapeHtml(item.id) +
          '" aria-current="' +
          String(item.active) +
          '">' +
          "<span>" +
          escapeHtml(item.name) +
          "</span>" +
          "<small>" +
          escapeHtml(
            formatCatalogueDate(item.updatedAt) +
              (item.draft ? " \u00b7 draft" : ""),
          ) +
          (item.sourceProjectId
            ? " · imported copy"
            : "") +
          "</small>" +
          "</button>" +
          "</li>",
      )
      .join("") +
    "</ul>"
  );
}

function layersHtml(vm: DesignerViewModel): string {
  if (vm.layers.length === 0) {
    return '<p class="designer-empty">No design layers.</p>';
  }
  return (
    '<ol class="designer-list">' +
    vm.layers
      .map(
        (layer) =>
          "<li>" +
          '<button type="button" data-action="select-layer" data-id="' +
          escapeHtml(layer.id) +
          '" aria-current="' +
          String(layer.selected) +
          '">' +
          "<span>" +
          escapeHtml(layer.name) +
          "</span>" +
          "<small>" +
          escapeHtml(layer.kind) +
          (layer.supported ? "" : " · unsupported") +
          (layer.visible ? "" : " · hidden") +
          "</small>" +
          "</button>" +
          "</li>",
      )
      .join("") +
    "</ol>"
  );
}

function selectedLayer(
  vm: DesignerViewModel,
): DesignerLayerItem | null {
  return vm.layers.find((layer) => layer.selected) ?? null;
}

function inspectorHtml(vm: DesignerViewModel): string {
  const layer = selectedLayer(vm);
  if (layer === null) {
    return '<p class="designer-empty">Select a layer.</p>';
  }
  const rules =
    layer.rules.length === 0
      ? '<p class="designer-empty">No label rules.</p>'
      : '<ul class="designer-rules">' +
        layer.rules
          .map(
            (rule) =>
              "<li><span>" +
              escapeHtml(rule.action + " " + rule.text) +
              '</span><button type="button" data-action="remove-rule" data-id="' +
              escapeHtml(rule.id) +
              '">Remove</button></li>',
          )
          .join("") +
        "</ul>";
  return `
    <label>
      Layer name
      <input
        id="designer-layer-name"
        data-field="layer-name"
        data-id="${escapeHtml(layer.id)}"
        value="${escapeHtml(layer.name)}"
      />
    </label>
    <label class="designer-check">
      <input
        type="checkbox"
        data-field="layer-visible"
        data-id="${escapeHtml(layer.id)}"
        ${layer.visible ? "checked" : ""}
      />
      Visible
    </label>
    <label>
      Opacity
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        data-field="layer-opacity"
        data-id="${escapeHtml(layer.id)}"
        value="${layer.opacity}"
      />
    </label>
    <div class="designer-row">
      <button type="button" data-action="move-layer-up" data-id="${escapeHtml(layer.id)}">Move up</button>
      <button type="button" data-action="move-layer-down" data-id="${escapeHtml(layer.id)}">Move down</button>
      <button type="button" data-action="delete-layer" data-id="${escapeHtml(layer.id)}">Delete layer</button>
    </div>
    <h3>Label rules</h3>
    ${rules}
    <div class="designer-row">
      <button type="button" data-action="add-hide-places" data-id="${escapeHtml(layer.id)}" ${layer.supported ? "" : "disabled"}>Hide places</button>
      <button type="button" data-action="add-show-countries" data-id="${escapeHtml(layer.id)}" ${layer.supported ? "" : "disabled"}>Show countries</button>
    </div>
  `;
}

function messagesHtml(vm: DesignerViewModel): string {
  const parts: string[] = [];
  if (vm.prompt === "save-or-discard") {
    parts.push(
      '<div class="designer-banner" role="alert">' +
        "<span>Save or discard the draft before switching projects.</span>" +
        '<button type="button" data-action="save-draft">Save draft</button>' +
        '<button type="button" data-action="discard-draft">Discard draft</button>' +
        "</div>",
    );
  }
  if (vm.error !== null) {
    parts.push(
      '<p class="designer-error" role="alert">' +
        escapeHtml(vm.error) +
        "</p>",
    );
  }
  for (const warning of vm.warnings) {
    parts.push(
      '<p class="designer-warning">' +
        escapeHtml(warning) +
        "</p>",
    );
  }
  if (vm.storagePersisted === false) {
    parts.push(
      '<p class="designer-warning">' +
        "Browser storage is evictable. Export projects you need to keep." +
        "</p>",
    );
  }
  return parts.join("");
}

export function renderDesigner(
  vm: DesignerViewModel,
): string {
  const layer = selectedLayer(vm);
  const previewDisabled =
    layer === null || !layer.supported;
  return `
  <section id="designer-app" class="designer-app" aria-label="Data Layer Designer">
    <header class="designer-toolbar">
      <div>
        <p class="designer-eyebrow">Data Layer Designer</p>
        <h2>${escapeHtml(vm.projectName ?? "No project")}${vm.draft ? " · draft" : ""}</h2>
      </div>
      <div class="designer-row">
        <button type="button" data-action="undo" ${vm.canUndo ? "" : "disabled"}>Undo</button>
        <button type="button" data-action="redo" ${vm.canRedo ? "" : "disabled"}>Redo</button>
        <button type="button" data-action="save-draft" ${vm.draft ? "" : "disabled"}>Save</button>
        <button type="button" data-action="discard-draft" ${vm.draft ? "" : "disabled"}>Discard</button>
        <button type="button" data-action="export-project" ${vm.projectName === null ? "disabled" : ""}>Export</button>
        <label class="designer-import">
          Import
          <input type="file" accept="application/json,.json" data-field="import-project" />
        </label>
        <button type="button" class="fullscreen-toggle designer-fullscreen-toggle" data-action="toggle-designer-fullscreen" aria-label="Toggle Designer fullscreen">
          <span class="fullscreen-icon"></span>
        </button>
      </div>
    </header>
    ${messagesHtml(vm)}
    <div class="designer-grid">
      <aside class="designer-panel" aria-label="Projects and layers">
        <h3>Projects</h3>
        <div class="designer-row">
          <input id="designer-new-name" data-field="new-project-name" placeholder="Untitled design" aria-label="New project name" />
          <button type="button" data-action="new-project">New</button>
        </div>
        ${catalogueHtml(vm)}
        <h3>Design layers</h3>
        ${layersHtml(vm)}
        <button type="button" data-action="add-label-layer" ${vm.projectName === null ? "disabled" : ""}>Add label layer</button>
      </aside>
      <div class="designer-preview-panel">
        <div class="designer-row designer-preview-controls">
          <label class="designer-check">
            <input type="checkbox" data-field="preview-mode" ${vm.previewMode ? "checked" : ""} ${previewDisabled ? "disabled" : ""} />
            Preview current layer only
          </label>
          <label>
            BaseMap
            <select data-field="basemap-kind">
              <option value="osm" ${vm.baseMapKind === "osm" ? "selected" : ""}>OSM</option>
              <option value="natural-earth" ${vm.baseMapKind === "natural-earth" ? "selected" : ""}>Natural Earth</option>
            </select>
          </label>
          <label>
            Style
            <select data-field="basemap-style" ${vm.baseMapKind === "osm" ? "" : "disabled"}>
              <option value="voyager" ${vm.baseMapStyle === "voyager" ? "selected" : ""}>Voyager</option>
              <option value="positron" ${vm.baseMapStyle === "positron" ? "selected" : ""}>Positron</option>
              <option value="dark-matter" ${vm.baseMapStyle === "dark-matter" ? "selected" : ""}>Dark Matter</option>
            </select>
          </label>
        </div>
        <div id="designer-preview-slot" class="designer-preview-slot" aria-label="Embedded globe preview"><p id="designer-attribution" class="globe-attribution"></p></div>
        <p class="designer-storage">
          Storage ${escapeHtml(vm.storageStatus)} · ${formatBytes(vm.storageUsage)} of ${formatBytes(vm.storageQuota)} · persisted ${vm.storagePersisted === null ? "unknown" : String(vm.storagePersisted)}
        </p>
      </div>
      <aside class="designer-panel" aria-label="Layer inspector">
        <h3>Inspector</h3>
        ${inspectorHtml(vm)}
      </aside>
    </div>
  </section>`;
}
