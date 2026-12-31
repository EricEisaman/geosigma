import { describe, expect, it } from "vitest";
import { globalPowerPlantsCatalogEntry } from "../model/data-catalog";
import type {
  DatasetExploration,
  DatasetFilter,
} from "../model/dataset-exploration";
import {
  datasetteExportLinks,
  datasetteMetadataUrl,
  datasettePinUrl,
  datasettePointsUrl,
  datasettePreviewUrl,
  fetchDatasettePinRows,
  fetchDatasettePreview,
  type DatasetteFetch,
  type DatasetteProgress,
  type DatasetteResponse,
} from "./datasette-client";

const entry = globalPowerPlantsCatalogEntry;
const source = entry.source;
if (source.kind !== "datasette") {
  throw new Error("Test entry must be Datasette");
}
const columns = source.queryTemplate.columns;
const fixedNow = () => new Date("2026-12-30T18:00:00Z");

function valueForColumn(
  column: string,
  index: number,
): unknown {
  switch (column) {
    case "gppd_idnr":
      return "GPP" + String(index);
    case "name":
      return "Plant " + String(index);
    case "country":
      return "US";
    case "country_long":
      return "United States";
    case "capacity_mw":
      return 100 + index;
    case "latitude":
      return 44 + index / 1000;
    case "longitude":
      return -70 - index / 1000;
    case "primary_fuel":
      return index % 2 === 0 ? "Solar" : "Wind";
    case "commissioning_year":
      return 2020;
    case "owner":
      return "Owner";
    case "source":
      return "Source";
    case "url":
      return "https://example.com";
    case "year_of_capacity_data":
      return 2024;
    case "estimated_generation_gwh":
      return 10.5;
    default:
      throw new Error("Unknown test column: " + column);
  }
}

function rowFactory(
  index: number,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return Object.fromEntries(
    columns.map((column) => [
      column,
      column in overrides
        ? overrides[column]
        : valueForColumn(column, index),
    ]),
  );
}

function geometryRow(
  index: number,
): Record<string, unknown> {
  return {
    latitude: valueForColumn("latitude", index),
    longitude: valueForColumn("longitude", index),
  };
}

type PayloadOptions = {
  readonly columns: readonly string[];
  readonly rows: readonly Record<string, unknown>[];
  readonly next?: string | null;
  readonly facets?: Record<string, unknown>;
};

function payload(
  options: PayloadOptions,
): Record<string, unknown> {
  const result: Record<string, unknown> = {
    ok: true,
    database: "global-power-plants",
    table: "global-power-plants",
    columns: ["rowid", ...options.columns],
    rows: options.rows.map((row, index) => [
      index + 1,
      ...options.columns.map((column) => row[column]),
    ]),
    next: options.next ?? null,
    truncated: false,
  };
  if (options.facets !== undefined) {
    result.facet_results = {
      results: options.facets,
      timed_out: [],
    };
  }
  return result;
}

function metadataPayload(
  totalRowCount: number,
): Record<string, unknown> {
  return {
    ok: true,
    database: "global-power-plants",
    tables: [
      {
        name: "global-power-plants",
        count: totalRowCount,
        count_truncated: false,
      },
    ],
  };
}

function response(
  body: unknown,
  ok = true,
  status = 200,
): DatasetteResponse {
  return {
    ok,
    status,
    text: async () =>
      typeof body === "string"
        ? body
        : JSON.stringify(body),
  };
}

const solarFilter: DatasetFilter = {
  field: "primary_fuel",
  operator: "exact",
  value: "Solar",
};

describe("Datasette client URLs", () => {
  it("encodes columns, filters, facets, sort, and cursor", () => {
    const exploration: DatasetExploration = {
      filters: [
        solarFilter,
        {
          field: "name",
          operator: "contains",
          value: "Plant",
        },
        {
          field: "capacity_mw",
          operator: "gt",
          value: 50,
        },
      ],
      facetFields: ["country_long", "primary_fuel"],
      sort: { field: "capacity_mw", direction: "desc" },
      pageCursor: "abc",
    };
    const url = new URL(
      datasettePreviewUrl(entry, exploration),
    );
    expect(url.searchParams.getAll("_col")).toEqual([
      ...columns,
    ]);
    expect(
      url.searchParams.get("primary_fuel__exact"),
    ).toBe("Solar");
    expect(url.searchParams.get("name__contains")).toBe(
      "Plant",
    );
    expect(url.searchParams.get("capacity_mw__gt")).toBe(
      "50",
    );
    expect(url.searchParams.getAll("_facet")).toEqual([
      "country_long",
      "primary_fuel",
    ]);
    expect(url.searchParams.get("_facet_size")).toBe("100");
    expect(url.searchParams.get("_sort_desc")).toBe(
      "capacity_mw",
    );
    expect(url.searchParams.get("_size")).toBe("100");
    expect(url.searchParams.get("_next")).toBe("abc");
    expect(url.searchParams.get("_labels")).toBe("off");
    expect(url.searchParams.get("_nosuggest")).toBe("1");
    expect(url.searchParams.get("_shape")).toBe("arrays");
    expect(url.searchParams.get("_extra")).toBe(
      "database,table,columns,facet_results",
    );
    expect(url.searchParams.get("_nofacet")).toBeNull();
    expect(datasetteMetadataUrl(entry)).toBe(
      "https://datasette.io/global-power-plants.json",
    );
    const points = new URL(
      datasettePointsUrl(entry, exploration, null),
    );
    expect(points.searchParams.get("_shape")).toBe(
      "arrays",
    );
    expect(points.searchParams.get("_extra")).toBe(
      "database,table,columns",
    );
    expect(points.searchParams.get("_nofacet")).toBe("1");
    const pin = new URL(
      datasettePinUrl(entry, [solarFilter], null),
    );
    expect(pin.searchParams.get("_shape")).toBe("arrays");
    expect(pin.searchParams.get("_extra")).toBe(
      "database,table,columns",
    );
    expect(pin.searchParams.get("_nofacet")).toBe("1");

    const exportLinks = datasetteExportLinks(entry, exploration);
    expect(exportLinks.map((link) => link.label)).toEqual([
      "Open in Datasette",
      "CSV all matching",
      "JSON current page",
    ]);
    const csv = new URL(exportLinks[1]?.url ?? "");
    expect(csv.pathname.endsWith(".csv")).toBe(true);
    expect(csv.searchParams.get("_stream")).toBe("on");
    expect(csv.searchParams.get("_dl")).toBe("on");
    const json = new URL(exportLinks[2]?.url ?? "");
    expect(json.searchParams.get("_shape")).toBe("objects");
    const html = new URL(exportLinks[0]?.url ?? "");
    expect(html.searchParams.getAll("_facet")).toEqual([
      "country_long",
      "primary_fuel",
    ]);
  });
});

describe("Datasette preview fetch", () => {
  it("fetches table page, total count, facets, and points", async () => {
    const rows = [
      rowFactory(1, { primary_fuel: "Solar" }),
      rowFactory(2, { primary_fuel: "Solar" }),
    ];
    const urls: string[] = [];
    const fetchFake: DatasetteFetch = async (url) => {
      urls.push(url);
      const parsed = new URL(url);
      const requestedColumns =
        parsed.searchParams.getAll("_col");
      if (parsed.pathname === "/global-power-plants.json") {
        return response(metadataPayload(33643));
      }
      if (
        requestedColumns.length === 2 &&
        requestedColumns.includes("latitude")
      ) {
        return response(
          payload({
            columns: ["latitude", "longitude"],
            rows: [geometryRow(1), geometryRow(2)],
          }),
        );
      }
      return response(
        payload({
          columns,
          rows,
          facets: {
            primary_fuel: {
              name: "primary_fuel",
              results: [
                {
                  value: "Solar",
                  count: 2,
                  selected: true,
                  label: "Solar",
                },
              ],
              truncated: false,
            },
          },
        }),
      );
    };

    const result = await fetchDatasettePreview(
      entry,
      {
        filters: [solarFilter],
        facetFields: ["primary_fuel"],
        sort: { field: "capacity_mw", direction: "desc" },
        pageCursor: null,
      },
      { fetch: fetchFake, now: fixedNow },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.errors.join("; "));
    }
    expect(result.value.preview.totalRowCount).toBe(33643);
    expect(result.value.preview.filteredRowCount).toBe(2);
    expect(result.value.preview.rows).toHaveLength(2);
    expect(result.value.preview.samplePoints).toHaveLength(
      2,
    );
    expect(result.value.preview.facets[0]?.values[0]).toEqual(
      {
        value: "Solar",
        count: 2,
        selected: true,
      },
    );
    expect(result.value.preview.fetchedBytes).toBeGreaterThan(
      0,
    );
    expect(urls).toHaveLength(3);
  });

  it("paginates preview points by cursor", async () => {
    const pointCursors: (string | null)[] = [];
    const fetchFake: DatasetteFetch = async (url) => {
      const parsed = new URL(url);
      const requestedColumns =
        parsed.searchParams.getAll("_col");
      if (
        requestedColumns.length === 2 &&
        requestedColumns.includes("latitude")
      ) {
        const cursor = parsed.searchParams.get("_next");
        pointCursors.push(cursor);
        if (cursor === null) {
          return response(
            payload({
              columns: ["latitude", "longitude"],
              rows: Array.from({ length: 1000 }, (_, i) =>
                geometryRow(i),
              ),
              next: "points-2",
            }),
          );
        }
        return response(
          payload({
            columns: ["latitude", "longitude"],
            rows: [geometryRow(1000)],
          }),
        );
      }
      return response(
        payload({
          columns,
          rows: Array.from({ length: 100 }, (_, i) =>
            rowFactory(i),
          ),
          next: "page-2",
        }),
      );
    };

    const result = await fetchDatasettePreview(
      entry,
      {
        filters: [],
        facetFields: [],
        sort: null,
        pageCursor: null,
      },
      { fetch: fetchFake, now: fixedNow },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.errors.join("; "));
    }
    expect(result.value.preview.rows).toHaveLength(100);
    expect(result.value.preview.samplePoints).toHaveLength(
      1001,
    );
    expect(result.value.preview.nextPageCursor).toBe(
      "page-2",
    );
    expect(pointCursors).toEqual([null, "points-2"]);
  });

  it("rejects schema drift and HTTP errors explicitly", async () => {
    const driftFetch: DatasetteFetch = async () =>
      response(
        payload({
          columns: [...columns, "secret"],
          rows: [rowFactory(1, { secret: "hidden" })],
        }),
      );
    const drift = await fetchDatasettePreview(
      entry,
      {
        filters: [],
        facetFields: [],
        sort: null,
        pageCursor: null,
      },
      { fetch: driftFetch, now: fixedNow },
    );
    expect(drift.ok).toBe(false);
    if (!drift.ok) {
      expect(drift.errors.join("; ")).toContain(
        "unexpected column: secret",
      );
    }

    const httpFetch: DatasetteFetch = async () =>
      response("blocked", false, 403);
    const http = await fetchDatasettePreview(
      entry,
      {
        filters: [],
        facetFields: [],
        sort: null,
        pageCursor: null,
      },
      { fetch: httpFetch, now: fixedNow },
    );
    expect(http.ok).toBe(false);
    if (!http.ok) {
      expect(http.errors.join("; ")).toContain("HTTP 403");
    }
  });
});

describe("Datasette pin fetch", () => {
  it("fetches all filtered rows with progress", async () => {
    const rows = [
      rowFactory(1, { primary_fuel: "Solar" }),
      rowFactory(2, { primary_fuel: "Solar" }),
    ];
    const fetchFake: DatasetteFetch = async () =>
      response(
        payload({
          columns,
          rows,
        }),
      );
    const progress: DatasetteProgress[] = [];
    const result = await fetchDatasettePinRows(
      entry,
      [solarFilter],
      {
        fetch: fetchFake,
        now: fixedNow,
        onProgress: (item) => {
          progress.push(item);
        },
      },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.errors.join("; "));
    }
    expect(result.value.rowCount).toBe(2);
    expect(result.value.rows).toHaveLength(2);
    expect(result.value.explorationFilters).toEqual([
      solarFilter,
    ]);
    expect(result.value.fetchedAt).toBe(
      "2026-12-30T18:00:00.000Z",
    );
    expect(
      progress[progress.length - 1]?.rowsFetched,
    ).toBe(2);
    expect(
      progress[progress.length - 1]?.totalRows,
    ).toBeNull();
  });

  it("stops during pagination when pin row cap is exceeded", async () => {
    const cappedEntry = {
      ...entry,
      snapshotPolicy: {
        ...entry.snapshotPolicy,
        maxRows: 2500,
      },
    };
    const pageRows = Array.from({ length: 1000 }, (_, i) =>
      rowFactory(i),
    );
    const urls: string[] = [];
    const fetchFake: DatasetteFetch = async (url) => {
      urls.push(url);
      const parsed = new URL(url);
      const cursor = Number(
        parsed.searchParams.get("_next") ?? "0",
      );
      return response(
        payload({
          columns,
          rows: pageRows,
          next: String(cursor + 1),
        }),
      );
    };
    const result = await fetchDatasettePinRows(
      cappedEntry,
      [],
      { fetch: fetchFake, now: fixedNow },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join("; ")).toContain("2500");
    }
    expect(urls).toHaveLength(3);
  });
});
