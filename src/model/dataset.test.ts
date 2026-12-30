import { describe, expect, it } from "vitest";
import { globalPowerPlantsCatalogEntry } from "./data-catalog";
import {
  decodeDatasetExploration,
  emptyDatasetExploration,
  encodeDatasetExploration,
  suggestedFacetFields,
  toggleDatasetSort,
  validateDatasetExploration,
  validateDatasetFacets,
  withFacetFilter,
  type DatasetExploration,
} from "./dataset-exploration";
import {
  canonicalJson,
  clearanceImpact,
  clearanceIsEmpty,
  createDatasetPreview,
  createSnapshotArtifact,
  sampleDatasetPoints,
  snapshotHashInput,
  snapshotMetadataFor,
  snapshotReferenceFor,
  validateDatasetRows,
  type LocalDataSummary,
} from "./dataset";

const entry = globalPowerPlantsCatalogEntry;

function row(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    gppd_idnr: "USA0001",
    name: "Example Solar",
    country: "USA",
    country_long: "United States of America",
    capacity_mw: 100,
    latitude: 43.9,
    longitude: -70.2,
    primary_fuel: "Solar",
    commissioning_year: 2020,
    owner: "Example Owner",
    source: "Example Source",
    url: null,
    year_of_capacity_data: 2024,
    estimated_generation_gwh: 150,
    ...overrides,
  };
}

function solarRows(): Record<string, unknown>[] {
  return [
    row(),
    row({
      gppd_idnr: "CAN0001",
      name: "Example Solar North",
      country: "CAN",
      country_long: "Canada",
      capacity_mw: 50,
      latitude: 49,
      longitude: -123,
    }),
  ];
}

function pointsFor(
  rows: readonly Record<string, unknown>[],
): { longitude: number; latitude: number }[] {
  return rows.map((item) => ({
    longitude: item.longitude as number,
    latitude: item.latitude as number,
  }));
}

const solarExploration: DatasetExploration = {
  filters: [
    {
      field: "primary_fuel",
      operator: "exact",
      value: "Solar",
    },
  ],
  facetFields: ["primary_fuel", "country_long"],
  sort: { field: "capacity_mw", direction: "desc" },
  pageCursor: null,
};

describe("Dataset exploration", () => {
  it("suggests categorical facet fields without identifiers", () => {
    const fields = suggestedFacetFields(entry);
    expect(fields).toContain("country");
    expect(fields).toContain("country_long");
    expect(fields).toContain("primary_fuel");
    expect(fields).toContain("owner");
    expect(fields).toContain("source");
    expect(fields).not.toContain("gppd_idnr");
    expect(fields).not.toContain("name");
    expect(fields).not.toContain("url");
  });

  it("validates filters, facets, sort, and cursor", () => {
    const result = validateDatasetExploration(entry, {
      filters: [
        {
          field: "primary_fuel",
          operator: "exact",
          value: "Solar",
        },
        {
          field: "capacity_mw",
          operator: "gt",
          value: 10,
        },
        {
          field: "owner",
          operator: "contains",
          value: "Example",
        },
        {
          field: "commissioning_year",
          operator: "is-not-null",
          value: null,
        },
      ],
      facetFields: ["primary_fuel", "country_long"],
      sort: { field: "capacity_mw", direction: "desc" },
      pageCursor: "cursor-2",
    });
    expect(result.ok).toBe(true);
  });

  it("rejects invalid exploration state", () => {
    const result = validateDatasetExploration(entry, {
      filters: [
        {
          field: "missing",
          operator: "exact",
          value: "x",
        },
        {
          field: "capacity_mw",
          operator: "contains",
          value: "100",
        },
        {
          field: "primary_fuel",
          operator: "gt",
          value: "Solar",
        },
      ],
      facetFields: ["primary_fuel", "primary_fuel"],
      sort: { field: "missing", direction: "asc" },
      pageCursor: "",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join("\n");
      expect(errors).toContain(
        "field is not in the Dataset schema",
      );
      expect(errors).toContain(
        "value does not match its field",
      );
      expect(errors).toContain("is duplicated");
      expect(errors).toContain("Sort field");
      expect(errors).toContain("pageCursor is invalid");
    }
  });

  it("round trips shareable URL exploration state", () => {
    const exploration: DatasetExploration = {
      filters: [
        {
          field: "owner",
          operator: "exact",
          value: "Example: Owner",
        },
        {
          field: "capacity_mw",
          operator: "gte",
          value: 25.5,
        },
        {
          field: "url",
          operator: "is-null",
          value: null,
        },
      ],
      facetFields: ["primary_fuel", "country_long"],
      sort: { field: "name", direction: "asc" },
      pageCursor: "next-page",
    };
    const encoded = encodeDatasetExploration(exploration);
    const decoded = decodeDatasetExploration(
      entry,
      "entry=datasette%2Fglobal-power-plants&" + encoded,
    );
    expect(decoded).toEqual({
      ok: true,
      value: exploration,
    });
  });

  it("replaces facet filters and toggles sort", () => {
    const filtered = withFacetFilter(
      {
        ...emptyDatasetExploration,
        pageCursor: "old-cursor",
      },
      "primary_fuel",
      "Solar",
    );
    const replaced = withFacetFilter(
      filtered,
      "primary_fuel",
      "Wind",
    );
    expect(replaced.filters).toEqual([
      {
        field: "primary_fuel",
        operator: "exact",
        value: "Wind",
      },
    ]);
    expect(replaced.facetFields).toEqual(["primary_fuel"]);
    expect(replaced.pageCursor).toBeNull();

    const ascending = toggleDatasetSort(
      replaced,
      "capacity_mw",
    );
    const descending = toggleDatasetSort(
      ascending,
      "capacity_mw",
    );
    const cleared = toggleDatasetSort(
      descending,
      "capacity_mw",
    );
    expect(ascending.sort).toEqual({
      field: "capacity_mw",
      direction: "asc",
    });
    expect(descending.sort).toEqual({
      field: "capacity_mw",
      direction: "desc",
    });
    expect(cleared.sort).toBeNull();
  });

  it("rejects facet counts and selected state drift", () => {
    const result = validateDatasetFacets(
      entry,
      solarExploration,
      [
        {
          field: "primary_fuel",
          truncated: false,
          values: [
            { value: "Wind", count: 1, selected: true },
            { value: "Solar", count: 2, selected: false },
          ],
        },
        {
          field: "country_long",
          truncated: false,
          values: [
            { value: "Canada", count: 1, selected: false },
          ],
        },
      ],
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join("\n");
      expect(errors).toContain("sorted by count");
      expect(errors).toContain(
        "selected state does not match filters",
      );
    }
  });
});

describe("Dataset rows and preview", () => {
  it("validates rows and derives points and extent", () => {
    const result = validateDatasetRows(entry, solarRows());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.points).toEqual([
        { longitude: -70.2, latitude: 43.9 },
        { longitude: -123, latitude: 49 },
      ]);
      expect(result.extent).toEqual({
        minLongitude: -123,
        minLatitude: 43.9,
        maxLongitude: -70.2,
        maxLatitude: 49,
      });
    }
  });

  it("rejects schema drift without repair", () => {
    const extra = row({ rowid: 1 });
    const missing = row();
    delete missing.owner;
    const wrongType = row({ capacity_mw: "100" });
    const badLatitude = row({ latitude: 100 });
    const nullName = row({ name: null });
    const result = validateDatasetRows(entry, [
      extra,
      missing,
      wrongType,
      badLatitude,
      nullName,
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join("\n");
      expect(errors).toContain("unknown field rowid");
      expect(errors).toContain("missing field owner");
      expect(errors).toContain(
        "field capacity_mw must be number",
      );
      expect(errors).toContain("latitude is out of range");
      expect(errors).toContain("field name must be string");
    }
  });

  it("samples points by deterministic stride", () => {
    const points = Array.from({ length: 10 }, (_, index) => ({
      longitude: index,
      latitude: index,
    }));
    expect(sampleDatasetPoints(points, 3)).toEqual([
      { longitude: 0, latitude: 0 },
      { longitude: 4, latitude: 4 },
      { longitude: 8, latitude: 8 },
    ]);
  });

  it("creates filtered preview with facets and blockers", () => {
    const rows = solarRows();
    const result = createDatasetPreview(entry, {
      fetchedAt: "2026-12-30T18:00:00Z",
      totalRowCount: 33643,
      filteredRowCount: 2,
      fetchedBytes: 1234,
      exploration: solarExploration,
      facets: [
        {
          field: "primary_fuel",
          truncated: false,
          values: [
            { value: "Solar", count: 2, selected: true },
          ],
        },
        {
          field: "country_long",
          truncated: false,
          values: [
            {
              value: "Canada",
              count: 1,
              selected: false,
            },
            {
              value: "United States of America",
              count: 1,
              selected: false,
            },
          ],
        },
      ],
      rows,
      points: pointsFor(rows),
      nextPageCursor: null,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.rows).toHaveLength(2);
      expect(result.value.samplePoints).toHaveLength(2);
      expect(result.value.fullPinBlocker).toBeNull();
      expect(result.value.filteredPinBlocker).toBeNull();
      expect(result.value.facets[0]?.values[0]).toEqual({
        value: "Solar",
        count: 2,
        selected: true,
      });
    }
  });

  it("creates zero-row filtered preview", () => {
    const result = createDatasetPreview(entry, {
      fetchedAt: "2026-12-30T18:00:00Z",
      totalRowCount: 33643,
      filteredRowCount: 0,
      fetchedBytes: 100,
      exploration: solarExploration,
      facets: [
        {
          field: "primary_fuel",
          truncated: false,
          values: [],
        },
        {
          field: "country_long",
          truncated: false,
          values: [],
        },
      ],
      rows: [],
      points: [],
      nextPageCursor: null,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.extent).toBeNull();
      expect(result.value.filteredPinBlocker).toBe(
        "No rows match the current filters.",
      );
      expect(result.value.fullPinBlocker).toBeNull();
    }
  });

  it("accepts a short last cursor page", () => {
    const rows = solarRows();
    const points = Array.from(
      { length: 102 },
      (_, index) => ({
        longitude: -70 + index / 1000,
        latitude: 44,
      }),
    );
    const result = createDatasetPreview(entry, {
      fetchedAt: "2026-12-30T18:00:00Z",
      totalRowCount: 33643,
      filteredRowCount: 102,
      fetchedBytes: 1234,
      exploration: {
        ...emptyDatasetExploration,
        pageCursor: "page-2",
      },
      facets: [],
      rows,
      points,
      nextPageCursor: null,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.rows).toHaveLength(2);
      expect(result.value.nextPageCursor).toBeNull();
    }
  });

  it("rejects preview page and point count drift", () => {
    const rows = solarRows();
    const result = createDatasetPreview(entry, {
      fetchedAt: "2026-12-30T18:00:00Z",
      totalRowCount: 33643,
      filteredRowCount: 2,
      fetchedBytes: 1234,
      exploration: emptyDatasetExploration,
      facets: [],
      rows: rows.slice(0, 1),
      points: pointsFor(rows).slice(0, 1),
      nextPageCursor: null,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join("\n");
      expect(errors).toContain(
        "preview rows must contain a valid page",
      );
      expect(errors).toContain(
        "Dataset point count must match row count",
      );
    }
  });
});

describe("Snapshot and clearance", () => {
  it("canonicalizes hash input by sorted keys", () => {
    expect(
      canonicalJson({ b: [{ d: 2, c: 1 }], a: true }),
    ).toBe('{"a":true,"b":[{"c":1,"d":2}]}');
    expect(() => canonicalJson({ a: undefined })).toThrow(
      "undefined field a",
    );
    expect(() => canonicalJson(Number.NaN)).toThrow(
      "non-finite",
    );

    const valid = validateDatasetRows(entry, solarRows());
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      const reversed = Object.fromEntries(
        Object.entries(valid.rows[0] ?? {}).reverse(),
      ) as (typeof valid.rows)[number];
      const first = snapshotHashInput(
        entry.schema,
        valid.rows,
        entry.geometryField,
      );
      const same = snapshotHashInput(
        entry.schema,
        [reversed, valid.rows[1] ?? reversed],
        entry.geometryField,
      );
      const reordered = snapshotHashInput(
        entry.schema,
        [...valid.rows].reverse(),
        entry.geometryField,
      );
      expect(same).toBe(first);
      expect(reordered).not.toBe(first);
    }
  });

  it("creates filtered Snapshot with provenance", () => {
    const result = createSnapshotArtifact(entry, {
      id: "snapshot-1",
      fetchedAt: "2026-12-30T18:00:00Z",
      fetchedBytes: 2048,
      rows: solarRows(),
      contentHash: "a".repeat(64),
      explorationFilters: solarExploration.filters,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.featureCount).toBe(2);
      expect(
        result.value.provenance.explorationFilters,
      ).toEqual(solarExploration.filters);
      expect(snapshotReferenceFor(result.value)).toEqual({
        snapshotId: "snapshot-1",
        contentHash: "a".repeat(64),
        catalogEntryId: "datasette/global-power-plants",
      });
      expect(
        snapshotMetadataFor(result.value, 4096).storedBytes,
      ).toBe(4096);
    }
  });

  it("rejects Snapshot caps and invalid provenance", () => {
    const cappedEntry = {
      ...entry,
      snapshotPolicy: {
        ...entry.snapshotPolicy,
        maxRows: 1,
      },
    };
    const result = createSnapshotArtifact(cappedEntry, {
      id: "snapshot-1",
      fetchedAt: "2026-12-30T18:00:00Z",
      fetchedBytes:
        entry.snapshotPolicy.maxFetchedBytes + 1,
      rows: solarRows(),
      contentHash: "not-a-hash",
      explorationFilters: [
        {
          field: "missing",
          operator: "exact",
          value: "x",
        },
      ],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join("\n");
      expect(errors).toContain("above the");
      expect(errors).toContain("byte pin cap");
      expect(errors).toContain("row pin cap");
      expect(errors).toContain("SHA-256 hex");
      expect(errors).toContain(
        "field is not in the Dataset schema",
      );
    }
  });

  it("separates clearance levels", () => {
    expect(clearanceImpact("fetched-data").keeps).toContain(
      "Layer Projects",
    );
    expect(clearanceImpact("fetched-data").keeps).toContain(
      "Catalogue Metadata",
    );
    expect(
      clearanceImpact("designer-projects").keeps,
    ).toContain("fetched Snapshots");
    expect(clearanceImpact("all-local-data").keeps).toEqual([
      "app shell",
      "bundled Natural Earth basemap",
    ]);

    const summary: LocalDataSummary = {
      previewCacheItems: 1,
      previewCacheBytes: 10,
      snapshotCount: 0,
      snapshotBytes: 0,
      designerProjectCount: 1,
      designerDraftCount: 0,
      catalogueMetadataCount: 1,
      designerBytes: 20,
    };
    expect(clearanceIsEmpty("preview-cache", summary)).toBe(
      false,
    );
    expect(clearanceIsEmpty("fetched-data", summary)).toBe(
      true,
    );
    expect(
      clearanceIsEmpty("designer-projects", summary),
    ).toBe(false);
    expect(clearanceIsEmpty("all-local-data", summary)).toBe(
      false,
    );
  });
});
