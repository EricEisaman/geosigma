export type ProjectCatalogViewEntry = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly layerCount: number;
  readonly datasetLayerCount: number;
  readonly totalPointCount: number;
  readonly layerNames: readonly string[];
  readonly updatedAt: string;
  readonly available: boolean;
  readonly unavailableReason: string | null;
};

export type ProjectCatalogViewModel = {
  readonly status: "loading" | "ready" | "error";
  readonly description: string;
  readonly entries: readonly ProjectCatalogViewEntry[];
  readonly skippedCount: number;
  readonly error: string | null;
  readonly notice: string | null;
  readonly openingEntryId: string | null;
  readonly openingStatus: string | null;
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function entryHtml(
  entry: ProjectCatalogViewEntry,
  openingEntryId: string | null,
): string {
  const opening = entry.id === openingEntryId;
  const disabled =
    !entry.available || openingEntryId !== null;
  const label = opening
    ? "Opening..."
    : entry.available
      ? "Open in Designer"
      : "Unavailable";
  const description =
    entry.description === ""
      ? ""
      : '<p class="project-catalog-description">' +
        escapeHtml(entry.description) +
        "</p>";
  const tags =
    entry.tags.length === 0
      ? ""
      : '<ul class="project-catalog-tags" ' +
        'aria-label="Tags">' +
        entry.tags
          .map(
            (tag) =>
              "<li>" + escapeHtml(tag) + "</li>",
          )
          .join("") +
        "</ul>";
  const layerNames =
    entry.layerNames.length === 0
      ? ""
      : '<details class="project-catalog-layers">' +
        "<summary>Layer names</summary><ul>" +
        entry.layerNames
          .map(
            (name) =>
              "<li>" + escapeHtml(name) + "</li>",
          )
          .join("") +
        "</ul></details>";
  const unavailable =
    entry.available ||
    entry.unavailableReason === null
      ? ""
      : '<p class="project-catalog-unavailable">' +
        escapeHtml(entry.unavailableReason) +
        "</p>";
  return (
    '<article class="project-catalog-card">' +
    "<h3>" +
    escapeHtml(entry.name) +
    "</h3>" +
    description +
    '<dl class="project-catalog-meta">' +
    "<div><dt>Layers</dt><dd>" +
    String(entry.layerCount) +
    "</dd></div>" +
    "<div><dt>Dataset layers</dt><dd>" +
    String(entry.datasetLayerCount) +
    "</dd></div>" +
    "<div><dt>Points</dt><dd>" +
    entry.totalPointCount.toLocaleString("en-US") +
    "</dd></div>" +
    "<div><dt>Updated</dt><dd>" +
    escapeHtml(entry.updatedAt.slice(0, 10)) +
    "</dd></div>" +
    "</dl>" +
    tags +
    layerNames +
    unavailable +
    '<button type="button" ' +
    'class="project-catalog-button" ' +
    'data-action="open-catalog-project" ' +
    'data-id="' +
    escapeHtml(entry.id) +
    '"' +
    (disabled ? " disabled" : "") +
    ">" +
    label +
    "</button>" +
    "</article>"
  );
}

export function renderProjectCatalog(
  vm: ProjectCatalogViewModel,
): string {
  const description =
    vm.description === ""
      ? ""
      : '<p class="lede">' +
        escapeHtml(vm.description) +
        "</p>";
  if (vm.status === "loading") {
    return (
      description +
      '<p class="project-catalog-status" ' +
      'role="status">Loading project catalog...</p>'
    );
  }
  if (vm.status === "error") {
    return (
      description +
      '<div class="project-catalog-error" ' +
      'role="alert"><p>' +
      escapeHtml(
        vm.error ?? "Project catalog could not load.",
      ) +
      '</p><button type="button" ' +
      'class="project-catalog-button" ' +
      'data-action="retry-project-catalog">' +
      "Retry</button></div>"
    );
  }
  const notice =
    vm.notice === null
      ? ""
      : '<p class="project-catalog-error" ' +
        'role="alert">' +
        escapeHtml(vm.notice) +
        "</p>";
  const opening =
    vm.openingStatus === null
      ? ""
      : '<p class="project-catalog-status" ' +
        'role="status">' +
        escapeHtml(vm.openingStatus) +
        "</p>";
  const skipped =
    vm.skippedCount === 0
      ? ""
      : '<p class="project-catalog-status">' +
        String(vm.skippedCount) +
        " catalog " +
        (vm.skippedCount === 1
          ? "entry was"
          : "entries were") +
        " skipped because " +
        (vm.skippedCount === 1 ? "it was" : "they were") +
        " invalid or duplicated.</p>";
  const entries =
    vm.entries.length === 0
      ? '<p class="project-catalog-status">' +
        "No published projects are available yet.</p>"
      : '<div class="project-catalog-grid">' +
        vm.entries
          .map((entry) =>
            entryHtml(entry, vm.openingEntryId),
          )
          .join("") +
        "</div>";
  return description + notice + opening + entries + skipped;
}
