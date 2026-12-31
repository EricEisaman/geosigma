export type DataFilterItem = {
  readonly index: number;
  readonly label: string;
};

export type DataFilterFieldItem = {
  readonly name: string;
  readonly type: string;
  readonly nullable: boolean;
};

export type DataFacetValueItem = {
  readonly label: string;
  readonly valueJson: string;
  readonly count: number;
  readonly selected: boolean;
};

export type DataFacetItem = {
  readonly field: string;
  readonly truncated: boolean;
  readonly values: readonly DataFacetValueItem[];
};

export type DataFacetFieldItem = {
  readonly field: string;
  readonly selected: boolean;
};

export type DataColumnItem = {
  readonly name: string;
  readonly unit: string | null;
  readonly sortDirection: "asc" | "desc" | null;
};

export type DataRowItem = {
  readonly cells: readonly (string | null)[];
};

export type DataSnapshotItem = {
  readonly id: string;
  readonly title: string;
  readonly featureCount: number;
  readonly fetchedAt: string;
  readonly fetchedBytes: number;
  readonly storedBytes: number | null;
  readonly licenseLabel: string;
  readonly attribution: string;
  readonly contentHash: string;
};

export type DataClearanceItem = {
  readonly level: string;
  readonly title: string;
  readonly detail: string;
  readonly removes: readonly string[];
  readonly keeps: readonly string[];
  readonly disabled: boolean;
};

export type DataPendingClearance = {
  readonly level: string;
  readonly title: string;
  readonly removes: readonly string[];
  readonly keeps: readonly string[];
  readonly affectedProjectNames: readonly string[];
  readonly showAffectedProjects: boolean;
};

export type DataExportLink = {
  readonly label: string;
  readonly url: string;
};

export type DataCatalogEntryItem = {
  readonly id: string;
  readonly title: string;
  readonly provider: string;
  readonly declaredRowCount: number | null;
  readonly selected: boolean;
};

export type DataViewModel = {
  readonly catalogEntries: readonly DataCatalogEntryItem[];
  readonly catalogSelectionDisabled: boolean;
  readonly title: string;
  readonly provider: string;
  readonly creatorsLabel: string;
  readonly homepage: string;
  readonly licenseName: string;
  readonly licenseUrl: string;
  readonly attribution: string;
  readonly termsUrl: string;
  readonly declaredRowCount: number | null;
  readonly categoryLabel: string;
  readonly formatLabel: string;
  readonly geometryLabel: string;
  readonly updateCadence: string;
  readonly status: string;
  readonly busy: boolean;
  readonly progressText: string | null;
  readonly error: string | null;
  readonly notice: string | null;
  readonly explorationUrl: string;
  readonly hasPreview: boolean;
  readonly hasPageCursor: boolean;
  readonly filters: readonly DataFilterItem[];
  readonly filterFields: readonly DataFilterFieldItem[];
  readonly facetFields: readonly DataFacetFieldItem[];
  readonly facets: readonly DataFacetItem[];
  readonly columns: readonly DataColumnItem[];
  readonly rows: readonly DataRowItem[];
  readonly filteredRowCount: number | null;
  readonly totalRowCount: number | null;
  readonly fetchedAt: string | null;
  readonly samplePointCount: number;
  readonly nextPageCursor: string | null;
  readonly exportLinks: readonly DataExportLink[];
  readonly fullPinBlocker: string | null;
  readonly filteredPinBlocker: string | null;
  readonly snapshots: readonly DataSnapshotItem[];
  readonly clearances: readonly DataClearanceItem[];
  readonly pendingClearance: DataPendingClearance | null;
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatNumber(value: number | null): string {
  return value === null
    ? "unknown"
    : value.toLocaleString("en-US");
}

function formatBytes(value: number | null): string {
  if (value === null) return "unknown size";
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) {
    return (value / 1024).toFixed(1) + " KB";
  }
  return (value / (1024 * 1024)).toFixed(1) + " MB";
}

function formatDate(iso: string | null): string {
  if (iso === null) return "not fetched yet";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString();
}

function disabled(condition: boolean): string {
  return condition ? " disabled" : "";
}

function messagesHtml(vm: DataViewModel): string {
  const parts: string[] = [];
  if (vm.progressText !== null) {
    parts.push(
      '<p class="data-progress" role="status">' +
        escapeHtml(vm.progressText) +
        "</p>",
    );
  }
  if (vm.error !== null) {
    parts.push(
      '<p class="data-error" role="alert">' +
        escapeHtml(vm.error) +
        "</p>",
    );
  }
  if (vm.notice !== null) {
    parts.push(
      '<p class="data-notice" role="status">' +
        escapeHtml(vm.notice) +
        "</p>",
    );
  }
  return parts.join("");
}

function catalogHtml(vm: DataViewModel): string {
  const options = vm.catalogEntries
    .map((entry) => {
      const rows =
        entry.declaredRowCount === null
          ? "row count unknown"
          : formatNumber(entry.declaredRowCount) +
            " declared rows";
      return (
        '<option value="' +
        escapeHtml(entry.id) +
        '"' +
        (entry.selected ? " selected" : "") +
        ">" +
        escapeHtml(
          entry.title +
            " \u00b7 " +
            entry.provider +
            " \u00b7 " +
            rows,
        ) +
        "</option>"
      );
    })
    .join("");
  return `
    <header class="data-catalog">
      <div class="data-catalog-head">
        <p class="data-eyebrow">Dataset catalog</p>
        <button type="button" class="fullscreen-toggle data-fullscreen-toggle" data-action="toggle-data-fullscreen" aria-label="Toggle Dataset catalog fullscreen" aria-pressed="false">
          <span class="fullscreen-icon"></span>
        </button>
      </div>
      <h2>Data</h2>
      <label class="data-catalog-select">
        Dataset
        <select
          id="data-catalog-entry"
          data-field="data-catalog-entry"${disabled(vm.catalogSelectionDisabled)}
        >
          ${options}
        </select>
      </label>
      <h3>${escapeHtml(vm.title)}</h3>
      <p class="data-meta">
        ${escapeHtml(vm.creatorsLabel)} via
        ${escapeHtml(vm.provider)} ·
        ${formatNumber(vm.declaredRowCount)} declared rows ·
        ${escapeHtml(vm.categoryLabel)} ·
        ${escapeHtml(vm.formatLabel)} ·
        ${escapeHtml(vm.geometryLabel)} ·
        updates ${escapeHtml(vm.updateCadence)}
      </p>
      <p class="data-attribution">
        ${escapeHtml(vm.attribution)}
      </p>
      <p class="data-links">
        <a href="${escapeHtml(vm.homepage)}" target="_blank" rel="noreferrer">Dataset home</a>
        <a href="${escapeHtml(vm.licenseUrl)}" target="_blank" rel="noreferrer">${escapeHtml(vm.licenseName)}</a>
        <a href="${escapeHtml(vm.termsUrl)}" target="_blank" rel="noreferrer">Terms</a>
      </p>
      <div class="data-row">
        <button type="button" data-action="data-load-preview"${disabled(vm.busy)}>
          ${vm.hasPreview ? "Reload preview" : "Explore table"}
        </button>
        <label class="data-share">
          Shareable exploration
          <input
            id="data-exploration-url"
            readonly
            value="${escapeHtml(vm.explorationUrl)}"
          />
        </label>
        <button type="button" data-action="data-copy-exploration-link">
          Copy link
        </button>
      </div>
    </header>`;
}

function filtersHtml(vm: DataViewModel): string {
  const active =
    vm.filters.length === 0
      ? '<p class="data-empty">No filters. Showing all rows.</p>'
      : '<ul class="data-filter-list">' +
        vm.filters
          .map(
            (filter) =>
              "<li><span>" +
              escapeHtml(filter.label) +
              '</span><button type="button" data-action="data-remove-filter" data-index="' +
              filter.index +
              '"' +
              disabled(vm.busy) +
              ">Remove</button></li>",
          )
          .join("") +
        "</ul>";
  const fields = vm.filterFields
    .map(
      (field) =>
        '<option value="' +
        escapeHtml(field.name) +
        '">' +
        escapeHtml(
          field.name +
            " (" +
            field.type +
            (field.nullable ? ", nullable" : "") +
            ")",
        ) +
        "</option>",
    )
    .join("");
  return `
    <section class="data-panel" aria-label="Filters">
      <div class="data-panel-head">
        <h3>Filters</h3>
        <button type="button" data-action="data-clear-filters"${disabled(vm.busy || vm.filters.length === 0)}>
          Clear filters
        </button>
      </div>
      ${active}
      <div class="data-filter-form">
        <label>
          Field
          <select id="data-filter-field">${fields}</select>
        </label>
        <label>
          Operator
          <select id="data-filter-operator">
            <option value="exact">is exactly</option>
            <option value="contains">contains</option>
            <option value="gt">is greater than</option>
            <option value="gte">is at least</option>
            <option value="lt">is less than</option>
            <option value="lte">is at most</option>
            <option value="is-null">is null</option>
            <option value="is-not-null">is not null</option>
          </select>
        </label>
        <label>
          Value
          <input id="data-filter-value" placeholder="Filter value" />
        </label>
        <button type="button" data-action="data-add-filter"${disabled(vm.busy)}>
          Add filter
        </button>
      </div>
    </section>`;
}

function facetsHtml(vm: DataViewModel): string {
  const choices = vm.facetFields
    .map(
      (item) =>
        '<label class="data-check"><input type="checkbox" data-field="data-facet-field" data-facet-field="' +
        escapeHtml(item.field) +
        '"' +
        (item.selected ? " checked" : "") +
        disabled(vm.busy) +
        " /> " +
        escapeHtml(item.field) +
        "</label>",
    )
    .join("");
  const facets =
    vm.facets.length === 0
      ? '<p class="data-empty">Load the preview to see facet counts.</p>'
      : vm.facets
          .map(
            (facet) =>
              '<section class="data-facet" aria-label="Facet ' +
              escapeHtml(facet.field) +
              '"><h4>' +
              escapeHtml(facet.field) +
              "</h4><ul>" +
              facet.values
                .map(
                  (value) =>
                    '<li><button type="button" data-action="data-facet-value" data-facet-field="' +
                    escapeHtml(facet.field) +
                    '" data-value-json="' +
                    escapeHtml(value.valueJson) +
                    '" aria-pressed="' +
                    String(value.selected) +
                    '"' +
                    disabled(vm.busy) +
                    "><span>" +
                    escapeHtml(value.label) +
                    "</span><strong>" +
                    formatNumber(value.count) +
                    "</strong></button></li>",
                )
                .join("") +
              "</ul>" +
              (facet.truncated
                ? '<p class="data-empty">More values exist than shown.</p>'
                : "") +
              "</section>",
          )
          .join("");
  return `
    <section class="data-panel" aria-label="Facets">
      <h3>Facets</h3>
      <div class="data-facet-fields">${choices}</div>
      <div class="data-facets">${facets}</div>
    </section>`;
}

function tableHtml(vm: DataViewModel): string {
  if (!vm.hasPreview) {
    return `
      <section class="data-panel" aria-label="Table preview">
        <h3>Table</h3>
        <p class="data-empty">
          Explore the table to load rows, facet counts, and sampled globe points.
        </p>
      </section>`;
  }
  const head = vm.columns
    .map((column) => {
      const arrow =
        column.sortDirection === "asc"
          ? " ▲"
          : column.sortDirection === "desc"
            ? " ▼"
            : "";
      const ariaSort =
        column.sortDirection === "asc"
          ? ' aria-sort="ascending"'
          : column.sortDirection === "desc"
            ? ' aria-sort="descending"'
            : "";
      return (
        "<th" +
        ariaSort +
        '><button type="button" data-action="data-sort" data-field-name="' +
        escapeHtml(column.name) +
        '" title="' +
        escapeHtml(column.name) +
        '"' +
        disabled(vm.busy) +
        ">" +
        escapeHtml(
          column.name +
            (column.unit === null
              ? ""
              : " (" + column.unit + ")") +
            arrow,
        ) +
        "</button></th>"
      );
    })
    .join("");
  const body =
    vm.rows.length === 0
      ? '<tr><td colspan="' +
        Math.max(vm.columns.length, 1) +
        '">No rows match these filters.</td></tr>'
      : vm.rows
          .map(
            (row) =>
              "<tr>" +
              row.cells
                .map((cell) =>
                  cell === null
                    ? '<td class="data-null" aria-label="null"></td>'
                    : '<td title="' +
                      escapeHtml(cell) +
                      '">' +
                      escapeHtml(cell) +
                      "</td>",
                )
                .join("") +
              "</tr>",
          )
          .join("");
  return `
    <section class="data-panel" aria-label="Table preview">
      <div class="data-panel-head">
        <h3>Table</h3>
        <p class="data-meta">
          ${formatNumber(vm.filteredRowCount)} matching rows of
          ${formatNumber(vm.totalRowCount)} · fetched
          ${escapeHtml(formatDate(vm.fetchedAt))} ·
          ${formatNumber(vm.samplePointCount)} sampled points on the
          <a href="#globe">globe</a>
        </p>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </section>`;
}

function previewActionsHtml(vm: DataViewModel): string {
  if (!vm.hasPreview) return "";
  const exports = vm.exportLinks
    .map(
      (link) =>
        '<a href="' +
        escapeHtml(link.url) +
        '" target="_blank" rel="noreferrer">' +
        escapeHtml(link.label) +
        "</a>",
    )
    .join("");
  const fullBlocker =
    vm.fullPinBlocker === null
      ? ""
      : '<p class="data-warning">' +
        escapeHtml(vm.fullPinBlocker) +
        "</p>";
  const filteredBlocker =
    vm.filteredPinBlocker === null
      ? ""
      : '<p class="data-warning">' +
        escapeHtml(vm.filteredPinBlocker) +
        "</p>";
  return `
    <section class="data-panel" aria-label="Preview actions">
      <h3>Pin and export</h3>
      <div class="data-row">
        <button type="button" data-action="data-first-page"${disabled(vm.busy || !vm.hasPageCursor)}>
          First page
        </button>
        <button type="button" data-action="data-next-page"${disabled(vm.busy || vm.nextPageCursor === null)}>
          Next page
        </button>
        ${exports}
      </div>
      <div class="data-row">
        <button type="button" data-action="data-pin-full"${disabled(vm.busy || vm.fullPinBlocker !== null)}>
          Pin full dataset
        </button>
        <button type="button" data-action="data-pin-filtered"${disabled(vm.busy || vm.filteredPinBlocker !== null)}>
          Pin filtered rows
        </button>
      </div>
      ${fullBlocker}
      ${filteredBlocker}
    </section>`;
}

function snapshotsHtml(vm: DataViewModel): string {
  const items =
    vm.snapshots.length === 0
      ? '<p class="data-empty">No pinned Snapshots yet.</p>'
      : '<ul class="data-snapshots">' +
        vm.snapshots
          .map(
            (snapshot) =>
              "<li><strong>" +
              escapeHtml(snapshot.title) +
              "</strong><span>" +
              formatNumber(snapshot.featureCount) +
              " rows · fetched " +
              escapeHtml(formatDate(snapshot.fetchedAt)) +
              " · " +
              formatBytes(snapshot.fetchedBytes) +
              " fetched · " +
              formatBytes(snapshot.storedBytes) +
              " stored · " +
              escapeHtml(snapshot.licenseLabel) +
              "</span><small>" +
              escapeHtml(snapshot.attribution) +
              "</small><code>" +
              escapeHtml(snapshot.contentHash) +
              "</code></li>",
          )
          .join("") +
        "</ul>";
  return `
    <section class="data-panel" aria-label="Pinned Snapshots">
      <h3>Pinned Snapshots</h3>
      ${items}
    </section>`;
}

function listHtml(items: readonly string[]): string {
  return (
    "<ul>" +
    items
      .map((item) => "<li>" + escapeHtml(item) + "</li>")
      .join("") +
    "</ul>"
  );
}

function storageHtml(vm: DataViewModel): string {
  const cards = vm.clearances
    .map(
      (item) => `
        <article class="data-clearance">
          <h4>${escapeHtml(item.title)}</h4>
          <p class="data-meta">${escapeHtml(item.detail)}</p>
          <p><strong>Removes</strong></p>
          ${listHtml(item.removes)}
          <p><strong>Keeps</strong></p>
          ${listHtml(item.keeps)}
          <button
            type="button"
            data-action="data-request-clearance"
            data-level="${escapeHtml(item.level)}"
            ${disabled(vm.busy || item.disabled)}
          >
            Clear ${escapeHtml(item.title)}
          </button>
        </article>`,
    )
    .join("");
  const pending = vm.pendingClearance;
  const confirmation =
    pending === null
      ? ""
      : `
        <section class="data-confirm" aria-label="Confirm clearance">
          <h4>Confirm: ${escapeHtml(pending.title)}</h4>
          <p><strong>Removes</strong></p>
          ${listHtml(pending.removes)}
          <p><strong>Keeps</strong></p>
          ${listHtml(pending.keeps)}
          ${
            pending.showAffectedProjects
              ? pending.affectedProjectNames.length === 0
                ? '<p>No Layer Projects reference these Snapshots.</p>'
                : "<p><strong>Affected Layer Projects</strong></p>" +
                  listHtml(pending.affectedProjectNames) +
                  "<p>Referencing layers will show a missing Snapshot error. Nothing will silently refetch.</p>"
              : ""
          }
          <div class="data-row">
            <button type="button" data-action="data-confirm-clearance"${disabled(vm.busy)}>
              Confirm clear
            </button>
            <button type="button" data-action="data-cancel-clearance"${disabled(vm.status === "clearing")}>
              Cancel
            </button>
          </div>
        </section>`;
  return `
    <section class="data-panel data-storage" aria-label="Storage">
      <h3>Storage</h3>
      <p class="data-meta">
        Clear only what you choose. Each level names what it removes and what it keeps.
      </p>
      ${confirmation}
      <div class="data-clearances">${cards}</div>
    </section>`;
}

export function renderDataStorage(
  vm: DataViewModel,
): string {
  return (
    '<div class="data-app data-storage-mirror">' +
    storageHtml(vm) +
    "</div>"
  );
}

export function renderData(vm: DataViewModel): string {
  return `
  <section id="data-app" class="data-app" aria-label="Data">
    ${catalogHtml(vm)}
    ${messagesHtml(vm)}
    ${filtersHtml(vm)}
    ${facetsHtml(vm)}
    ${tableHtml(vm)}
    ${previewActionsHtml(vm)}
    ${snapshotsHtml(vm)}
    ${storageHtml(vm)}
  </section>`;
}
