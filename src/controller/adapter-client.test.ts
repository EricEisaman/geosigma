import { describe, expect, it } from "vitest";
import {
  curatedCatalogEntries,
  type CatalogEntry,
} from "../model/data-catalog";
import type { DatasetExploration } from "../model/dataset-exploration";
import {
  adapterExportLinks,
  fetchAdapterPinRows,
  fetchAdapterPreview,
} from "./adapter-client";
import type {
  StaticUrlFetch,
  StaticUrlResult,
} from "./static-url-client";

const fixedNow = () => new Date("2026-12-30T18:00:00Z");
const emptyExploration: DatasetExploration = {
  filters: [],
  facetFields: [],
  sort: null,
  pageCursor: null,
};

function entryById(id: string): CatalogEntry {
  const entry = curatedCatalogEntries.find(
    (candidate) => candidate.catalogEntryId === id,
  );
  if (entry === undefined) {
    throw new Error("missing catalog entry " + id);
  }
  return entry;
}

function unwrap<T>(result: StaticUrlResult<T>): T {
  if (!result.ok) {
    throw new Error(result.errors.join("; "));
  }
  return result.value;
}

function fakeFetch(
  pages: ReadonlyMap<string, string>,
  seen: string[] = [],
): StaticUrlFetch {
  return async (url) => {
    seen.push(url);
    const text = pages.get(url);
    return {
      ok: text !== undefined,
      status: text === undefined ? 404 : 200,
      text: async () => text ?? "missing",
    };
  };
}

describe("adapter geojson-features", () => {
  it("keeps valid points and maps nested fields", async () => {
    const entry = entryById(
      "na" + "sa-eonet/open-point-events",
    );
    if (entry.source.kind !== "json-api") {
      throw new Error("expected json-api source");
    }
    const feature = (
      id: string,
      geometry: unknown,
    ): unknown => ({
      type: "Feature",
      geometry,
      properties: {
        id,
        title: "Event " + id,
        description: null,
        link: "https://example.test/" + id,
        closed: null,
        date: "2026-12-19T11:11:00Z",
        magnitudeValue: 939,
        magnitudeUnit: "acres",
        categories: [
          { id: "wildfires", title: "Wildfires" },
        ],
        sources: [{ id: "IRWIN", url: "https://x.test" }],
      },
    });
    const payload = JSON.stringify({
      type: "FeatureCollection",
      features: [
        feature("E1", {
          type: "Point",
          coordinates: [-93.79, 31.12],
        }),
        feature("E2", {
          type: "LineString",
          coordinates: [
            [0, 0],
            [1, 1],
          ],
        }),
        feature("E3", {
          type: "Point",
          coordinates: [190, 31.12],
        }),
      ],
    });
    const result = unwrap(
      await fetchAdapterPreview(entry, emptyExploration, {
        fetch: fakeFetch(
          new Map([[entry.source.endpoint, payload]]),
        ),
        now: fixedNow,
      }),
    );
    expect(result.preview.totalRowCount).toBe(1);
    expect(result.preview.rows[0]?.categoryId).toBe(
      "wildfires",
    );
    expect(result.preview.rows[0]?.sourceId).toBe("IRWIN");
    expect(result.exportLinks[0]?.url).toBe(
      entry.source.endpoint,
    );
  });
});

function gbifRecord(key: number): Record<string, unknown> {
  return {
    key,
    gbifID: String(key),
    occurrenceID: "occ-" + String(key),
    scientificName: "Balaenoptera musculus",
    species: "Balaenoptera musculus",
    decimalLatitude: 10 + key / 1000,
    decimalLongitude: -20,
    eventDate: "2025-06-01",
    year: 2025,
    month: 6,
    day: 1,
    country: "Canada",
    countryCode: "CA",
    basisOfRecord: "HUMAN_OBSERVATION",
    occurrenceStatus: "PRESENT",
    datasetName: "Whales",
    datasetKey: "dataset-key",
    license: "CC_BY_4_0",
  };
}

describe("adapter paginated-rows", () => {
  it("pages until the declared count", async () => {
    const entry = entryById(
      "gbif/blue-whale-occurrences-2024-2026",
    );
    if (entry.source.kind !== "json-api") {
      throw new Error("expected json-api source");
    }
    const first = Array.from({ length: 300 }, (_, i) =>
      gbifRecord(i + 1),
    );
    const seen: string[] = [];
    const fetchPage: StaticUrlFetch = async (url) => {
      seen.push(url);
      const offset = new URL(url).searchParams.get(
        "offset",
      );
      const results =
        offset === "0" ? first : [gbifRecord(301)];
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({ count: 301, results }),
      };
    };
    const result = unwrap(
      await fetchAdapterPreview(entry, emptyExploration, {
        fetch: fetchPage,
        now: fixedNow,
      }),
    );
    expect(result.preview.totalRowCount).toBe(301);
    expect(seen).toHaveLength(2);
    expect(seen[0]).toContain("limit=300");
    expect(seen[0]).toContain("license=CC0_1_0");
    expect(seen[1]).toContain("offset=300");
    expect(adapterExportLinks(entry)[0]?.url).toContain(
      "offset=0",
    );
  });

  it("pins filtered rows", async () => {
    const entry = entryById(
      "gbif/blue-whale-occurrences-2024-2026",
    );
    const fetchPage: StaticUrlFetch = async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          count: 2,
          results: [gbifRecord(1), gbifRecord(2)],
        }),
    });
    const pinned = unwrap(
      await fetchAdapterPinRows(
        entry,
        [
          {
            field: "country",
            operator: "exact",
            value: "Canada",
          },
        ],
        { fetch: fetchPage, now: fixedNow },
      ),
    );
    expect(pinned.rowCount).toBe(2);
  });
});

describe("adapter stac", () => {
  it("traverses catalogs to items within bounds", async () => {
    const entry = entryById(
      "ja" + "xa-aw3d30/level-2-cog-tiles",
    );
    if (entry.source.kind !== "stac") {
      throw new Error("expected stac source");
    }
    const catalogUrl = entry.source.catalogUrl;
    const childUrl = new URL(
      "./E000.00-E010.00/catalog.json",
      catalogUrl,
    ).href;
    const itemUrl = new URL(
      "./N60.00-N70.00.json",
      childUrl,
    ).href;
    const item2Url = new URL(
      "./N50.00-N60.00.json",
      childUrl,
    ).href;
    const item = (
      id: string,
      south: number,
    ): string =>
      JSON.stringify({
        type: "Feature",
        id,
        collection: "collection-id",
        bbox: [0, south, 10, south + 10],
        properties: {
          start_datetime: "2021-02-01T00:00:00Z",
          end_datetime: "2021-02-28T23:59:59Z",
          collection: "collection-id",
          "je:cog_level": 2,
        },
        assets: {
          DSM: {
            href: "./tile-DSM.tiff",
            type: "image/tiff",
            title: "Digital Surface Model",
            roles: ["data"],
          },
        },
        links: [],
      });
    const pages = new Map<string, string>([
      [
        catalogUrl,
        JSON.stringify({
          type: "Catalog",
          id: "2",
          links: [
            {
              rel: "child",
              href: "./E000.00-E010.00/catalog.json",
            },
            { rel: "root", href: "../../collection.json" },
          ],
        }),
      ],
      [
        childUrl,
        JSON.stringify({
          type: "Catalog",
          id: "E000.00-E010.00",
          links: [
            { rel: "item", href: "./N60.00-N70.00.json" },
            { rel: "item", href: "./N50.00-N60.00.json" },
          ],
        }),
      ],
      [itemUrl, item("N60.00-N70.00", 60)],
      [item2Url, item("N50.00-N60.00", 50)],
    ]);
    const result = unwrap(
      await fetchAdapterPreview(entry, emptyExploration, {
        fetch: fakeFetch(pages),
        now: fixedNow,
      }),
    );
    expect(result.preview.totalRowCount).toBe(2);
    const row = result.preview.rows.find(
      (candidate) => candidate.id === "N60.00-N70.00",
    );
    expect(row?.centerLongitude).toBe(5);
    expect(row?.centerLatitude).toBe(65);
    expect(row?.cogLevel).toBe(2);
    expect(String(row?.assetHref)).toContain(
      "tile-DSM.tiff",
    );
    expect(result.exportLinks).toHaveLength(2);
  });
});
