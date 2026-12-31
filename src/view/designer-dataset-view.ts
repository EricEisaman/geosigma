export type DesignerDatasetItem = {
  readonly sourceTitle: string;
  readonly representedRowCount: number;
  readonly totalRowCount: number;
  readonly pointCount: number;
  readonly fields: readonly string[];
  readonly syncEnabled: boolean;
  readonly color: string;
  readonly tooltipsEnabled: boolean;
  readonly tooltipFields: readonly string[];
  readonly clusteringEnabled: boolean;
  readonly clusterMethod: "elbow" | "silhouette";
  readonly automaticClusterCount: number | null;
  readonly clusterCount: number | null;
  readonly clusterCountOverride: number | null;
  readonly clusterVisualScale: number;
};

const swatches = [
  "#ff2e8c", "#00d4ff", "#7c4dff", "#00e676",
  "#ffea00", "#ff6d00", "#ffffff", "#111111",
];

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll(String.fromCharCode(34), "&quot;");
}

function dataId(id: string): string {
  return `data-id="${esc(id)}"`;
}

function pressed(value: boolean): string {
  return `aria-pressed="${String(value)}"`;
}

function toggleButton(
  action: string,
  id: string,
  label: string,
  on: boolean,
  disabled: boolean,
): string {
  const off = disabled ? " disabled" : "";
  return [
    `<button type="button" data-action="${action}"`,
    ` ${dataId(id)} ${pressed(on)}${off}>`,
    `${esc(label)}</button>`,
  ].join("");
}

function swatchHtml(id: string, color: string, current: string) {
  const on = color === current;
  return [
    `<button type="button" class="designer-swatch"`,
    ` data-action="set-dataset-color" ${dataId(id)}`,
    ` data-color="${color}" style="--swatch: ${color}"`,
    ` aria-label="Use data point color ${color}"`,
    ` ${pressed(on)}></button>`,
  ].join("");
}

function colorHtml(id: string, d: DesignerDatasetItem): string {
  const sw = swatches
    .map((color) => swatchHtml(id, color, d.color))
    .join("");
  return [
    `<div class="designer-color-picker"><label>`,
    `Data point color <span class="designer-color-inputs">`,
    `<input type="color" data-field="dataset-color"`,
    ` ${dataId(id)} value="${esc(d.color)}"`,
    ` aria-label="Choose data point color" />`,
    `<input type="text" data-field="dataset-color-hex"`,
    ` ${dataId(id)} value="${esc(d.color)}"`,
    ` aria-label="Data point color hex value" />`,
    `</span></label>`,
    `<div class="designer-swatches"`,
    ` aria-label="Data point color swatches">${sw}</div>`,
    `</div>`,
  ].join("");
}

function tooltipFieldHtml(
  id: string,
  d: DesignerDatasetItem,
  field: string,
): string {
  const checked = d.tooltipFields.includes(field)
    ? " checked" : "";
  return [
    `<label class="designer-check">`,
    `<input type="checkbox" data-field="tooltip-field"`,
    ` ${dataId(id)} data-field-name="${esc(field)}"`,
    `${checked} /> ${esc(field)}</label>`,
  ].join("");
}

function summaryHtml(d: DesignerDatasetItem): string {
  return [
    `<p class="designer-empty">${esc(d.sourceTitle)}`,
    ` · ${d.pointCount.toLocaleString()} points`,
    ` · ${d.representedRowCount.toLocaleString()} of`,
    ` ${d.totalRowCount.toLocaleString()} rows</p>`,
  ].join("");
}

function clusterCountHtml(
  id: string,
  d: DesignerDatasetItem,
): string {
  const count = d.clusterCount;
  const downOff =
    !d.clusteringEnabled || count === null || count <= 1
      ? " disabled" : "";
  const upOff =
    !d.clusteringEnabled || count === null ||
    count >= d.pointCount ? " disabled" : "";
  return [
    `<div class="designer-cluster-count">`,
    `<span>Cluster count</span>`,
    `<button type="button"`,
    ` data-action="cluster-count-down" ${dataId(id)}`,
    ` aria-label="Decrease cluster count"${downOff}>-</button>`,
    `<strong>${count ?? "—"}</strong>`,
    `<button type="button"`,
    ` data-action="cluster-count-up" ${dataId(id)}`,
    ` aria-label="Increase cluster count"${upOff}>+</button>`,
    `</div>`,
  ].join("");
}

function clusterHtml(id: string, d: DesignerDatasetItem): string {
  const label = d.clusteringEnabled
    ? "Disable K-Means Clustering"
    : "Enable K-Means Clustering";
  const elbow = d.clusterMethod === "elbow" ? " selected" : "";
  const sil =
    d.clusterMethod === "silhouette" ? " selected" : "";
  const auto = d.automaticClusterCount ?? "not calculated";
  const over = d.clusterCountOverride === null
    ? "" : ` · override ${d.clusterCountOverride}`;
  return [
    toggleButton("toggle-clustering", id, label,
      d.clusteringEnabled, d.pointCount === 0),
    `<label>Cluster count method`,
    `<select data-field="cluster-method" ${dataId(id)}>`,
    `<option value="elbow"${elbow}>Elbow Method</option>`,
    `<option value="silhouette"${sil}>Silhouette Score</option>`,
    `</select></label>`,
    `<p class="designer-empty">Automatic k: ${auto}${over}</p>`,
    clusterCountHtml(id, d),
    `<label>K-Means Clustering Visual Scale`,
    `<input type="range" min="0.1" max="5" step="0.05"`,
    ` data-field="cluster-visual-scale" ${dataId(id)}`,
    ` value="${d.clusterVisualScale}" />`,
    `<output>${d.clusterVisualScale.toFixed(2)}x</output></label>`,
  ].join("");
}

function syncHtml(id: string, d: DesignerDatasetItem): string {
  const checked = d.syncEnabled ? " checked" : "";
  return [
    `<label class="designer-check">`,
    `<input type="checkbox" data-field="dataset-sync"`,
    ` ${dataId(id)}${checked} /> Sync</label>`,
  ].join("");
}

export function datasetPresentationHtml(
  id: string,
  d: DesignerDatasetItem | null,
): string {
  if (d === null) return "";
  const fields = d.fields
    .map((field) => tooltipFieldHtml(id, d, field))
    .join("");
  const tipLabel = d.tooltipsEnabled
    ? "Disable Tooltips" : "Enable Tooltips";
  const hint = d.clusteringEnabled
    ? `<p class="designer-empty">` +
      `Selected numeric fields show means.</p>`
    : "";
  return [
    `<section class="designer-presentation-section"`,
    ` aria-label="Dataset presentation">`,
    syncHtml(id, d),
    summaryHtml(d),
    colorHtml(id, d),
    toggleButton("toggle-tooltips", id, tipLabel,
      d.tooltipsEnabled, false),
    `<fieldset class="designer-tooltip-fields">`,
    `<legend>Tooltip fields</legend>`,
    hint,
    `<div class="designer-tooltip-field-list">${fields}</div>`,
    `</fieldset>`,
    clusterHtml(id, d),
    `</section>`,
  ].join("");
}

export function shareButtonHtml(
  disabled: boolean,
  status: string | null,
): string {
  const off = disabled ? " disabled" : "";
  const note = status === null ? "" : [
    `<span class="designer-share-status" role="status">`,
    `${esc(status)}</span>`,
  ].join("");
  return [
    `<button type="button" class="designer-share-button"`,
    ` data-action="share-project" aria-label="Copy share link"`,
    ` title="Copy share link"${off}>`,
    `<${"svg"} viewBox="0 0 24 24" aria-hidden="true">`,
    `<circle cx="18" cy="5" r="3"></circle>`,
    `<circle cx="6" cy="12" r="3"></circle>`,
    `<circle cx="18" cy="19" r="3"></circle>`,
    `<path d="M8.6 13.5l6.8 4"></path>`,
    `<path d="M15.4 6.5l-6.8 4"></path></svg></button>`,
    note,
  ].join("");
}

export function addDatasetLayerHtml(
  canAdd: boolean,
  adding: boolean,
  label: string | null,
): string {
  const off = canAdd ? "" : " disabled";
  const text = adding ? "Adding layer..."
    : "Add layer from Dataset Catalog";
  const note = label === null ? ""
    : `<p class="designer-empty">${esc(label)}</p>`;
  return [
    `<button type="button" data-action="add-dataset-layer"${off}>`,
    `${text}</button>`,
    note,
  ].join("");
}
