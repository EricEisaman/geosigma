import { describe, expect, it } from "vitest";
import {
  globalPowerPlantsCatalogEntry,
  naturalEarthPopulatedPlacesCatalogEntry,
  ourAirportsCatalogEntry,
} from "../model/data-catalog";
import type {
  DatasetExploration,
  DatasetFilter,
} from "../model/dataset-exploration";
import {
  fetchStaticUrlPinRows,
  fetchStaticUrlPreview,
  staticUrlExportLinks,
  type StaticUrlFetch,
  type StaticUrlProgress,
  type StaticUrlResponse,
  type StaticUrlResult,
} from "./static-url-client";

const fixedNow = () => new Date("2026-12-30T18:00:00Z");
const emptyExploration: DatasetExploration = {
  filters: [],
  facetFields: [],
  sort: null,
  pageCursor: null,
};

function unwrap<T>(result: StaticUrlResult<T>): T {
  if (!result.ok) {
    throw new Error(result.errors.join("; "));
  }
  return result.value;
}

function expectError<T>(
  result: StaticUrlResult<T>,
  text: string,
): void {
  if (result.ok) {
    throw new Error("Expected an error result");
  }
  expect(result.errors.join(" ")).toContain(text);
}

function response(
  text: string,
  ok = true,
  status = 200,
): StaticUrlResponse {
  return {
    ok,
    status,
    text: async () => text,
  };
}

function fetchReturning(
  text: string,
): StaticUrlFetch {
  return async () => response(text);
}

const airportHeader = [
  "id",
  "ident",
  "type",
  "name",
  "latitude_deg",
  "longitude_deg",
  "elevation_ft",
  "continent",
  "iso_country",
  "iso_region",
  "municipality",
  "scheduled_service",
  "icao_code",
  "iata_code",
  "gps_code",
  "local_code",
  "home_link",
  "wikipedia_link",
  "keywords",
];

function csvCell(value: string): string {
  return /[",\n\r]/.test(value)
    ? '"' + value.replaceAll('"', '""') + '"'
    : value;
}

function airportValues(
  index: number,
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    id: String(index + 1),
    ident: "K" + String(index).padStart(3, "0"),
    type:
      index % 2 === 0
        ? "large_airport"
        : "small_airport",
    name: 'Airport, "North" ' + String(index),
    latitude_deg: String(43 + index / 1000),
    longitude_deg: String(-70 - index / 1000),
    elevation_ft:
      index % 3 === 0 ? "" : String(100 + index),
    continent: "NA",
    iso_country: "US",
    iso_region: "US-ME",
    municipality: index % 2 === 0 ? "Portland" : "",
    scheduled_service: index % 2 === 0 ? "yes" : "no",
    icao_code: "",
    iata_code: "",
    gps_code: "",
    local_code: "",
    home_link: "https://example.com",
    wikipedia_link: "",
    keywords: "",
    ...overrides,
  };
}

function airportCsv(
  rows: readonly Record<string, string>[],
  header: readonly string[] = airportHeader,
): string {
  return [
    header.join(","),
    ...rows.map((row, index) => {
      const values = airportValues(index, row);
      return header
        .map((column) => csvCell(values[column] ?? ""))
        .join(",");
    }),
  ].join("\n");
}

function generatedAirportCsv(
  count: number,
  overridesForIndex: (
    index: number,
  ) => Record<string, string> = () => ({}),
): string {
  return airportCsv(
    Array.from({ length: count }, (_, index) =>
      overridesForIndex(index),
    ),
  );
}

const fourAirports = airportCsv([
  {
    type: "large_airport",
    name: "Alpha Airport",
    elevation_ft: "300",
    municipality: "Portland",
  },
  {
    type: "small_airport",
    name: "Beta Field",
    elevation_ft: "",
    municipality: "",
  },
  {
    type: "large_airport",
    name: "Gamma Airport",
    elevation_ft: "100",
    continent: "EU",
    iso_country: "FR",
    iso_region: "FR-IDF",
    municipality: "Paris",
  },
  {
    type: "large_airport",
    name: "Delta Airport",
    elevation_ft: "200",
    iso_country: "CA",
    iso_region: "CA-ON",
    municipality: "Toronto",
  },
]);

describe("static CSV preview", () => {
  it("parses, coerces, sorts, facets, and reports progress", async () => {
    const progress: StaticUrlProgress[] = [];
    let requestedUrl = "";
    let requestedSignal: AbortSignal | undefined;
    const controller = new AbortController();
    const result = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          filters: [],
          facetFields: ["type", "continent"],
          sort: {
            field: "elevation_ft",
            direction: "desc",
          },
          pageCursor: null,
        },
        {
          fetch: async (url, init) => {
            requestedUrl = url;
            requestedSignal = init?.signal;
            return response(fourAirports);
          },
          signal: controller.signal,
          now: fixedNow,
          onProgress: (item) => progress.push(item),
        },
      ),
    );

    expect(requestedUrl).toBe(
      "https://davidmegginson.github.io/ourairports-data/airports.csv",
    );
    expect(requestedSignal).toBe(controller.signal);
    expect(result.preview.totalRowCount).toBe(4);
    expect(result.preview.filteredRowCount).toBe(4);
    expect(result.preview.fetchedAt).toBe(
      "2026-12-30T18:00:00.000Z",
    );
    expect(result.preview.fetchedBytes).toBe(
      new TextEncoder().encode(fourAirports).length,
    );
    expect(
      result.preview.rows.map((row) => row.id),
    ).toEqual([1, 4, 3, 2]);
    expect(result.preview.rows[3]?.elevation_ft).toBeNull();
    expect(result.preview.rows[3]?.municipality).toBeNull();
    expect(result.preview.samplePoints).toHaveLength(4);
    expect(result.preview.facets).toEqual([
      {
        field: "type",
        values: [
          {
            value: "large_airport",
            count: 3,
            selected: false,
          },
          {
            value: "small_airport",
            count: 1,
            selected: false,
          },
        ],
        truncated: false,
      },
      {
        field: "continent",
        values: [
          { value: "NA", count: 3, selected: false },
          { value: "EU", count: 1, selected: false },
        ],
        truncated: false,
      },
    ]);
    expect(result.exportLinks).toEqual([
      {
        label: "CSV source file (all rows)",
        url: requestedUrl,
      },
    ]);
    expect(progress).toEqual([
      {
        phase: "preview-points",
        rowsFetched: 4,
        totalRows: 4,
        fetchedBytes: result.preview.fetchedBytes,
      },
    ]);
  });

  it("applies exact, contains, comparison, and null filters", async () => {
    const filtered = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          filters: [
            {
              field: "type",
              operator: "exact",
              value: "large_airport",
            },
            {
              field: "elevation_ft",
              operator: "gte",
              value: 200,
            },
          ],
          facetFields: ["type", "continent"],
          sort: { field: "id", direction: "asc" },
          pageCursor: null,
        },
        {
          fetch: fetchReturning(fourAirports),
          now: fixedNow,
        },
      ),
    );
    expect(
      filtered.preview.rows.map((row) => row.id),
    ).toEqual([1, 4]);
    expect(filtered.preview.facets[0]?.values).toEqual([
      {
        value: "large_airport",
        count: 2,
        selected: true,
      },
    ]);

    const contains = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          ...emptyExploration,
          filters: [
            {
              field: "name",
              operator: "contains",
              value: "ALPHA",
            },
          ],
        },
        { fetch: fetchReturning(fourAirports) },
      ),
    );
    expect(
      contains.preview.rows.map((row) => row.name),
    ).toEqual(["Alpha Airport"]);

    const nullMunicipality = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          ...emptyExploration,
          filters: [
            {
              field: "municipality",
              operator: "is-null",
              value: null,
            },
          ],
        },
        { fetch: fetchReturning(fourAirports) },
      ),
    );
    expect(
      nullMunicipality.preview.rows.map(
        (row) => row.id,
      ),
    ).toEqual([2]);
  });

  it("paginates with static offset cursors", async () => {
    const csv = generatedAirportCsv(205);
    const fetch = fetchReturning(csv);
    const first = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          ...emptyExploration,
          sort: { field: "id", direction: "asc" },
        },
        { fetch, now: fixedNow },
      ),
    );
    expect(first.preview.rows).toHaveLength(100);
    expect(first.preview.nextPageCursor).toBe(
      "static-offset:100",
    );

    const second = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          ...emptyExploration,
          sort: { field: "id", direction: "asc" },
          pageCursor: first.preview.nextPageCursor,
        },
        { fetch, now: fixedNow },
      ),
    );
    expect(second.preview.rows[0]?.id).toBe(101);
    expect(second.preview.nextPageCursor).toBe(
      "static-offset:200",
    );

    const third = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          ...emptyExploration,
          sort: { field: "id", direction: "asc" },
          pageCursor: second.preview.nextPageCursor,
        },
        { fetch, now: fixedNow },
      ),
    );
    expect(third.preview.rows).toHaveLength(5);
    expect(third.preview.rows[4]?.id).toBe(205);
    expect(third.preview.nextPageCursor).toBeNull();
  });

  it("truncates facets at 100 values", async () => {
    const csv = generatedAirportCsv(105, (index) => ({
      iso_country:
        "C" + String(index).padStart(3, "0"),
    }));
    const result = unwrap(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        {
          ...emptyExploration,
          facetFields: ["iso_country"],
        },
        { fetch: fetchReturning(csv), now: fixedNow },
      ),
    );
    expect(result.preview.facets[0]?.truncated).toBe(
      true,
    );
    expect(result.preview.facets[0]?.values).toHaveLength(
      100,
    );
    expect(
      result.preview.facets[0]?.values[99]?.value,
    ).toBe("C099");
  });
});

describe("static pin and explicit errors", () => {
  const largeAirportFilter: DatasetFilter = {
    field: "type",
    operator: "exact",
    value: "large_airport",
  };

  it("pins filtered CSV rows with progress", async () => {
    const progress: StaticUrlProgress[] = [];
    const result = unwrap(
      await fetchStaticUrlPinRows(
        ourAirportsCatalogEntry,
        [largeAirportFilter],
        {
          fetch: fetchReturning(fourAirports),
          now: fixedNow,
          onProgress: (item) => progress.push(item),
        },
      ),
    );
    expect(result.rowCount).toBe(3);
    expect(result.rows.map((row) => row.id)).toEqual([
      1, 3, 4,
    ]);
    expect(result.fetchedAt).toBe(
      "2026-12-30T18:00:00.000Z",
    );
    expect(result.explorationFilters).toEqual([
      largeAirportFilter,
    ]);
    expect(progress).toEqual([
      {
        phase: "pin-rows",
        rowsFetched: 3,
        totalRows: 3,
        fetchedBytes: result.fetchedBytes,
      },
    ]);
  });

  it("rejects empty pins and cap violations", async () => {
    expectError(
      await fetchStaticUrlPinRows(
        ourAirportsCatalogEntry,
        [
          {
            field: "type",
            operator: "exact",
            value: "seaplane_base",
          },
        ],
        { fetch: fetchReturning(fourAirports) },
      ),
      "No rows match the current filters.",
    );

    const rowCappedEntry = {
      ...ourAirportsCatalogEntry,
      snapshotPolicy: {
        ...ourAirportsCatalogEntry.snapshotPolicy,
        maxRows: 2,
      },
    };
    expectError(
      await fetchStaticUrlPreview(
        rowCappedEntry,
        emptyExploration,
        { fetch: fetchReturning(fourAirports) },
      ),
      "row preview point cap",
    );
    expectError(
      await fetchStaticUrlPinRows(rowCappedEntry, [], {
        fetch: fetchReturning(fourAirports),
      }),
      "row pin cap",
    );

    const byteCappedEntry = {
      ...ourAirportsCatalogEntry,
      snapshotPolicy: {
        ...ourAirportsCatalogEntry.snapshotPolicy,
        maxFetchedBytes: 10,
      },
    };
    expectError(
      await fetchStaticUrlPreview(
        byteCappedEntry,
        emptyExploration,
        { fetch: fetchReturning(fourAirports) },
      ),
      "above the 10 byte cap",
    );
  });

  it("rejects invalid cursors and schema drift", async () => {
    for (const pageCursor of [
      "abc",
      "static-offset:4",
      "static-offset:1",
    ]) {
      expectError(
        await fetchStaticUrlPreview(
          ourAirportsCatalogEntry,
          { ...emptyExploration, pageCursor },
          { fetch: fetchReturning(fourAirports) },
        ),
        "page cursor",
      );
    }

    const missingColumn = airportCsv(
      [{}],
      airportHeader.filter(
        (column) => column !== "iso_country",
      ),
    );
    expectError(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        emptyExploration,
        { fetch: fetchReturning(missingColumn) },
      ),
      "missing column: iso_country",
    );

    expectError(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        emptyExploration,
        {
          fetch: fetchReturning(
            airportCsv([{ id: "not-an-integer" }]),
          ),
        },
      ),
      "row 0 field id must be integer",
    );

    expectError(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        emptyExploration,
        {
          fetch: fetchReturning(
            airportHeader.join(",") + '\n"broken',
          ),
        },
      ),
      "unterminated quoted field",
    );
  });

  it("rejects HTTP errors and non-static entries", async () => {
    expectError(
      await fetchStaticUrlPreview(
        ourAirportsCatalogEntry,
        emptyExploration,
        {
          fetch: async () =>
            response("down", false, 503),
        },
      ),
      "HTTP 503: down",
    );
    expectError(
      await fetchStaticUrlPreview(
        globalPowerPlantsCatalogEntry,
        emptyExploration,
        { fetch: fetchReturning(fourAirports) },
      ),
      "not a static-url Dataset",
    );
  });
});

function placeFeature(
  index: number,
  overrides: Record<string, unknown> = {},
  geometry: unknown = {
    type: "Point",
    coordinates: [
      -70 - index / 1000,
      43 + index / 1000,
    ],
  },
): Record<string, unknown> {
  return {
    type: "Feature",
    properties: {
      ne_id: 1000 + index,
      name: "Place " + String(index),
      nameascii: "Place " + String(index),
      adm0name: "United States of America",
      adm0_a3: "USA",
      adm1name: "Maine",
      iso_a2: "US",
      featurecla: "Admin-1 capital",
      scalerank: 2,
      labelrank: 4,
      pop_max: 70000,
      megacity: 0,
      worldcity: 0,
      adm0cap: 0,
      extra_property: "ignored",
      ...overrides,
    },
    geometry,
  };
}

function geoJsonText(
  features: readonly unknown[],
): string {
  return JSON.stringify({
    type: "FeatureCollection",
    features,
  });
}

const threePlaces = geoJsonText([
  placeFeature(0, { name: "Portland", nameascii: "Portland" }),
  placeFeature(1, {
    name: "Boston",
    nameascii: "Boston",
    adm1name: "Massachusetts",
    scalerank: 1,
    labelrank: "3",
    pop_max: 675000,
  }),
  placeFeature(2, {
    name: "Paris",
    nameascii: "Paris",
    adm0name: "France",
    adm0_a3: "FRA",
    adm1name: null,
    iso_a2: "FR",
    featurecla: "Admin-0 capital",
    scalerank: 0,
    labelrank: undefined,
    pop_max: 2100000,
    adm0cap: 1,
  }),
]);

describe("static GeoJSON preview and pin", () => {
  it("parses geometry, coerces scalars, filters, sorts, and facets", async () => {
    const result = unwrap(
      await fetchStaticUrlPreview(
        naturalEarthPopulatedPlacesCatalogEntry,
        {
          filters: [
            {
              field: "adm0_a3",
              operator: "exact",
              value: "USA",
            },
          ],
          facetFields: [
            "adm0name",
            "featurecla",
            "scalerank",
          ],
          sort: {
            field: "pop_max",
            direction: "desc",
          },
          pageCursor: null,
        },
        {
          fetch: fetchReturning(threePlaces),
          now: fixedNow,
        },
      ),
    );
    expect(result.preview.totalRowCount).toBe(3);
    expect(result.preview.filteredRowCount).toBe(2);
    expect(
      result.preview.rows.map((row) => row.name),
    ).toEqual(["Boston", "Portland"]);
    expect(result.preview.rows[0]?.labelrank).toBe(3);
    expect(result.preview.rows[0]?.geometry).toEqual({
      type: "Point",
      coordinates: [-70.001, 43.001],
    });
    expect(result.preview.samplePoints).toEqual([
      { longitude: -70.001, latitude: 43.001 },
      { longitude: -70, latitude: 43 },
    ]);
    expect(result.preview.facets[2]).toEqual({
      field: "scalerank",
      values: [
        { value: 1, count: 1, selected: false },
        { value: 2, count: 1, selected: false },
      ],
      truncated: false,
    });
    expect(result.exportLinks).toEqual([
      {
        label: "GeoJSON source file (all rows)",
        url: "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson",
      },
    ]);
    expect(
      staticUrlExportLinks(
        naturalEarthPopulatedPlacesCatalogEntry,
      ),
    ).toEqual(result.exportLinks);
  });

  it("pins GeoJSON rows with nullable and missing properties", async () => {
    const result = unwrap(
      await fetchStaticUrlPinRows(
        naturalEarthPopulatedPlacesCatalogEntry,
        [
          {
            field: "featurecla",
            operator: "exact",
            value: "Admin-0 capital",
          },
        ],
        {
          fetch: fetchReturning(threePlaces),
          now: fixedNow,
        },
      ),
    );
    expect(result.rowCount).toBe(1);
    expect(result.rows[0]?.name).toBe("Paris");
    expect(result.rows[0]?.adm1name).toBeNull();
    expect(result.rows[0]?.labelrank).toBeNull();
    expect(result.rows[0]?.geometry).toEqual({
      type: "Point",
      coordinates: [-70.002, 43.002],
    });
  });

  it("rejects invalid GeoJSON and schema drift", async () => {
    expectError(
      await fetchStaticUrlPreview(
        naturalEarthPopulatedPlacesCatalogEntry,
        emptyExploration,
        { fetch: fetchReturning("{") },
      ),
      "not valid JSON",
    );
    expectError(
      await fetchStaticUrlPreview(
        naturalEarthPopulatedPlacesCatalogEntry,
        emptyExploration,
        {
          fetch: fetchReturning(
            JSON.stringify({
              type: "Feature",
              features: [],
            }),
          ),
        },
      ),
      "must be a FeatureCollection",
    );
    expectError(
      await fetchStaticUrlPreview(
        naturalEarthPopulatedPlacesCatalogEntry,
        emptyExploration,
        {
          fetch: fetchReturning(
            geoJsonText([
              placeFeature(
                0,
                {},
                {
                  type: "LineString",
                  coordinates: [
                    [-70, 43],
                    [-71, 44],
                  ],
                },
              ),
            ]),
          ),
        },
      ),
      "row 0 field geometry must be a GeoJSON Point",
    );
    expectError(
      await fetchStaticUrlPreview(
        naturalEarthPopulatedPlacesCatalogEntry,
        emptyExploration,
        {
          fetch: fetchReturning(
            geoJsonText([
              placeFeature(0, { name: undefined }),
            ]),
          ),
        },
      ),
      "row 0 field name must be string, not null",
    );
  });
});
