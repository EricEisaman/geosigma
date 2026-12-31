import { describe, expect, it } from "vitest";
import {
  renderData,
  renderDataStorage,
  type DataViewModel,
} from "./data-view";

function viewModel(): DataViewModel {
  return {
    catalogEntries: [
      {
        id: "datasette/global-power-plants",
        title: "Global Power Plant Database",
        provider: "Datasette",
        declaredRowCount: 33643,
        selected: true,
      },
      {
        id: "ourairports/airports",
        title: "Airports",
        provider: "OurAirports",
        declaredRowCount: 86623,
        selected: false,
      },
      {
        id: "natural-earth/populated-places",
        title: "Populated Places",
        provider: "Natural Earth",
        declaredRowCount: 7342,
        selected: false,
      },
    ],
    catalogSelectionDisabled: false,
    title: "Global <Power> Plant Database",
    provider: "Datasette",
    creatorsLabel: "World Resources Institute",
    homepage: "https://datasette.io/global-power-plants",
    licenseName: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    attribution: "Attribution <required>",
    termsUrl: "https://creativecommons.org/licenses/by/4.0/",
    declaredRowCount: 33643,
    categoryLabel: "industrial",
    formatLabel: "datasette-json-rows",
    geometryLabel: "point",
    updateCadence: "manual",
    status: "idle",
    busy: false,
    progressText: null,
    error: null,
    notice: null,
    explorationUrl: "https://example.com/#data?x=1",
    hasPreview: true,
    hasPageCursor: false,
    filters: [{ index: 0, label: "primary_fuel is Solar" }],
    filterFields: [
      { name: "primary_fuel", type: "string", nullable: false },
    ],
    facetFields: [
      { field: "primary_fuel", selected: true },
    ],
    facets: [
      {
        field: "primary_fuel",
        truncated: false,
        values: [
          {
            label: "Solar",
            valueJson: '"Solar"',
            count: 100,
            selected: true,
          },
        ],
      },
    ],
    columns: [
      { name: "name", unit: null, sortDirection: "asc" },
      { name: "capacity_mw", unit: "MW", sortDirection: null },
    ],
    rows: [{ cells: ["Plant <One>", null] }],
    filteredRowCount: 100,
    totalRowCount: 33643,
    fetchedAt: "2026-12-30T18:00:00Z",
    samplePointCount: 25,
    nextPageCursor: "cursor-2",
    exportLinks: [
      {
        label: "Open in Datasette",
        url: "https://example.com/table",
      },
      {
        label: "CSV all matching",
        url: "https://example.com/table.csv",
      },
      {
        label: "JSON current page",
        url: "https://example.com/table.json",
      },
    ],
    fullPinBlocker: null,
    filteredPinBlocker: "Filtered pin is blocked.",
    snapshots: [],
    clearances: [
      {
        level: "preview-cache",
        title: "Preview cache",
        detail: "1 item",
        removes: ["temporary preview rows"],
        keeps: ["Snapshots"],
        disabled: false,
      },
      {
        level: "fetched-data",
        title: "Fetched Snapshots",
        detail: "0 Snapshots",
        removes: ["pinned Snapshots"],
        keeps: ["Layer Projects"],
        disabled: true,
      },
      {
        level: "designer-projects",
        title: "Designer projects",
        detail: "1 project",
        removes: ["Layer Projects"],
        keeps: ["fetched Snapshots"],
        disabled: false,
      },
      {
        level: "all-local-data",
        title: "All local data",
        detail: "2 items",
        removes: ["preview cache", "Snapshots"],
        keeps: ["app shell"],
        disabled: false,
      },
    ],
    pendingClearance: {
      level: "fetched-data",
      title: "Fetched Snapshots",
      removes: ["pinned Snapshots"],
      keeps: ["Layer Projects"],
      affectedProjectNames: ["Plant map"],
      showAffectedProjects: true,
    },
  };
}

describe("data view", () => {
  it("renders Datasette style exploration above the table", () => {
    const html = renderData(viewModel());
    expect(html.indexOf("Filters")).toBeLessThan(
      html.indexOf("Facets"),
    );
    expect(html.indexOf("Facets")).toBeLessThan(
      html.indexOf('class="data-table"'),
    );
    expect(html).toContain("primary_fuel is Solar");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain(">100</strong>");
    expect(html).toContain('aria-sort="ascending"');
    expect(html).toContain("CSV all matching");
    expect(html).toContain("JSON current page");
    expect(html).toContain("Pin full dataset");
    expect(html).toContain("Filtered pin is blocked.");
  });

  it("renders catalog selector with selected dataset", () => {
    const html = renderData(viewModel());
    expect(html).toContain('id="data-catalog-entry"');
    expect(html).toContain(
      'data-field="data-catalog-entry"',
    );
    expect(html).toContain(
      '<option value="datasette/global-power-plants" selected>',
    );
    expect(html).toContain(
      'value="ourairports/airports"',
    );
    expect(html).toContain("86,623 declared rows");
    expect(html).toContain(
      'value="natural-earth/populated-places"',
    );
    expect(
      renderData({
        ...viewModel(),
        catalogSelectionDisabled: true,
      }),
    ).toContain('data-field="data-catalog-entry" disabled');
  });

  it("renders catalog fullscreen toggle opposite eyebrow", () => {
    const html = renderData(viewModel());
    expect(html).toContain('class="data-catalog-head"');
    expect(html).toContain(
      'data-action="toggle-data-fullscreen"',
    );
    expect(html).toContain(
      'aria-label="Toggle Dataset catalog fullscreen"',
    );
    expect(html.indexOf("Dataset catalog")).toBeLessThan(
      html.indexOf('data-action="toggle-data-fullscreen"'),
    );
    expect(
      html.indexOf('data-action="toggle-data-fullscreen"'),
    ).toBeLessThan(html.indexOf("<h2>Data</h2>"));
  });

  it("renders visible four level storage clearance", () => {
    const html = renderData(viewModel());
    expect(html).toContain('aria-label="Storage"');
    expect(html).toContain("Clear Preview cache");
    expect(html).toContain("Clear Fetched Snapshots");
    expect(html).toContain("Clear Designer projects");
    expect(html).toContain("Clear All local data");
    expect(html).toContain("Affected Layer Projects");
    expect(html).toContain("Plant map");
    expect(html).toContain(
      "Nothing will silently refetch.",
    );
    expect(renderDataStorage(viewModel())).toContain(
      "data-storage-mirror",
    );
  });

  it("escapes catalog and row text", () => {
    const html = renderData(viewModel());
    expect(html).toContain("Global &lt;Power&gt;");
    expect(html).toContain("Attribution &lt;required&gt;");
    expect(html).toContain("Plant &lt;One&gt;");
    expect(html).not.toContain("Plant <One>");
  });
});
