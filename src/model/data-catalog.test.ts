import { describe, expect, it } from "vitest";
import {
  alphaPinCaps,
  curatedCatalogEntries,
  globalPowerPlantsCatalogEntry,
  naturalEarthPopulatedPlacesCatalogEntry,
  ourAirportsCatalogEntry,
  validateCatalogEntry,
} from "./data-catalog";

function draft(): Record<string, unknown> {
  return JSON.parse(
    JSON.stringify(globalPowerPlantsCatalogEntry),
  ) as Record<string, unknown>;
}

function record(
  value: unknown,
): Record<string, unknown> {
  return value as Record<string, unknown>;
}

function array(value: unknown): unknown[] {
  return value as unknown[];
}

function errorsFor(
  value: Record<string, unknown>,
): readonly string[] {
  const result = validateCatalogEntry(value);
  return result.ok ? [] : result.errors;
}

function expectError(
  value: Record<string, unknown>,
  text: string,
): void {
  expect(errorsFor(value).join("\n")).toContain(text);
}

describe("Catalog Entry manifest", () => {
  it("admits the verified Datasette global power plants entry", () => {
    const result = validateCatalogEntry(
      globalPowerPlantsCatalogEntry,
    );
    expect(result.ok).toBe(true);
    expect(curatedCatalogEntries).toHaveLength(10);
    expect(
      new Set(
        curatedCatalogEntries.map(
          (entry) => entry.catalogEntryId,
        ),
      ).size,
    ).toBe(10);
    for (const entry of curatedCatalogEntries) {
      const validation = validateCatalogEntry(entry);
      expect(
        validation.ok,
        entry.catalogEntryId +
          JSON.stringify(validation),
      ).toBe(true);
    }
    expect(
      globalPowerPlantsCatalogEntry.catalogEntryId,
    ).toBe("datasette/global-power-plants");
    expect(
      globalPowerPlantsCatalogEntry.license.spdxId,
    ).toBe("CC-BY-4.0");
    expect(
      globalPowerPlantsCatalogEntry.snapshotPolicy,
    ).toEqual(alphaPinCaps);
    expect(
      globalPowerPlantsCatalogEntry.declaredRowCount,
    ).toBe(33643);
  });

  it("admits earth-wide static-url catalog entries", () => {
    const entries = [
      ourAirportsCatalogEntry,
      naturalEarthPopulatedPlacesCatalogEntry,
    ];
    for (const entry of entries) {
      expect(validateCatalogEntry(entry).ok).toBe(true);
      expect(entry.accessKind).toBe("static-url");
      expect(entry.license.family).toBe("public-domain");
      expect(entry.declaredExtent).not.toBeNull();
      const extent = entry.declaredExtent;
      if (extent !== null) {
        expect(
          extent.maxLongitude - extent.minLongitude,
        ).toBeGreaterThan(350);
        expect(
          extent.maxLatitude - extent.minLatitude,
        ).toBeGreaterThan(150);
      }
    }
    expect(ourAirportsCatalogEntry.catalogEntryId).toBe(
      "ourairports/airports",
    );
    expect(ourAirportsCatalogEntry.format).toBe("csv");
    expect(
      ourAirportsCatalogEntry.suggestedFacetFields,
    ).toContain("iso_country");
    expect(
      naturalEarthPopulatedPlacesCatalogEntry.catalogEntryId,
    ).toBe("natural-earth/populated-places");
    expect(
      naturalEarthPopulatedPlacesCatalogEntry.format,
    ).toBe("geojson");
    expect(
      naturalEarthPopulatedPlacesCatalogEntry
        .suggestedFacetFields,
    ).toContain("adm0name");
    expect(
      curatedCatalogEntries.map(
        (entry) => entry.catalogEntryId,
      ),
    ).toEqual([
      "datasette/global-power-plants",
      "ourairports/airports",
      "natural-earth/populated-places",
      "ourairports/navaids",
      "natural-earth/ports",
      "natural-earth/elevation-points",
      "usgs/earthquakes-past-month",
      "nasa-eonet/open-point-events",
      "jaxa-aw3d30/level-2-cog-tiles",
      "gbif/blue-whale-occurrences-2024-2026",
    ]);
  });

  it("rejects invalid suggested facet fields", () => {
    const duplicate = draft();
    duplicate.suggestedFacetFields = ["country", "country"];
    expectError(
      duplicate,
      "suggestedFacetFields has duplicate field country",
    );

    const absent = draft();
    absent.suggestedFacetFields = ["missing"];
    expectError(
      absent,
      "suggestedFacetFields field is absent " +
        "from schema: missing",
    );

    const numeric = draft();
    numeric.suggestedFacetFields = ["capacity_mw"];
    expectError(
      numeric,
      "suggestedFacetFields field is not " +
        "categorical: capacity_mw",
    );
  });

  it("rejects unknown taxonomy axis values", () => {
    const category = draft();
    category.category = "space";
    expectError(category, "category is not an allowed value");

    const access = draft();
    access.accessKind = "ftp";
    expectError(access, "accessKind is not an allowed value");

    const format = draft();
    format.format = "parquet";
    expectError(format, "format is not an allowed value");

    const geometry = draft();
    geometry.geometryKind = "polygon";
    expectError(
      geometry,
      "alpha Catalog Entry geometryKind must be point",
    );
  });

  it("rejects missing attribution and non-allowlisted licenses", () => {
    const attribution = draft();
    attribution.attribution = "";
    expectError(
      attribution,
      "attribution must be a non-empty string",
    );

    const nonCommercial = draft();
    record(nonCommercial.license).family = "CC-BY-NC";
    expectError(
      nonCommercial,
      "license.family is not an allowed value",
    );

    const spdxMismatch = draft();
    record(spdxMismatch.license).spdxId = "CC-BY-NC-4.0";
    expectError(
      spdxMismatch,
      "license.spdxId does not match license.family",
    );

    const shareAlike = draft();
    record(shareAlike.license).shareAlike = true;
    expectError(
      shareAlike,
      "license.shareAlike does not match license.family",
    );
  });

  it("requires explicit public domain statement", () => {
    const missing = draft();
    const missingLicense = record(missing.license);
    missingLicense.family = "public-domain";
    missingLicense.spdxId = null;
    expectError(
      missing,
      "public-domain license requires explicitStatement",
    );

    const explicit = draft();
    const explicitLicense = record(explicit.license);
    explicitLicense.family = "public-domain";
    explicitLicense.spdxId = null;
    explicitLicense.explicitStatement =
      "Source states this dataset is in the public domain.";
    expect(validateCatalogEntry(explicit).ok).toBe(true);
  });

  it("rejects duplicate schema and absent geometry or time fields", () => {
    const duplicate = draft();
    array(duplicate.schema).push({
      name: "name",
      type: "string",
      nullable: false,
      unit: null,
    });
    expectError(duplicate, "schema has duplicate field name");

    const geometry = draft();
    record(geometry.geometryField).latitudeField = "lat";
    expectError(
      geometry,
      "geometryField.latitudeField is absent from schema: lat",
    );

    const time = draft();
    time.timeField = "commissioned";
    expectError(
      time,
      "timeField is absent from schema: commissioned",
    );
  });

  it("rejects Datasette query and cap violations", () => {
    const columns = draft();
    const query = record(
      record(columns.source).queryTemplate,
    );
    query.columns = array(query.columns).filter(
      (column) => column !== "owner",
    );
    expectError(
      columns,
      "source.queryTemplate.columns must match schema fields",
    );

    const pageSize = draft();
    record(
      record(pageSize.source).queryTemplate,
    ).pageSize = 5000;
    expectError(
      pageSize,
      "source.queryTemplate.pageSize must not exceed 1000",
    );

    const fetchedBytes = draft();
    record(fetchedBytes.snapshotPolicy).maxFetchedBytes =
      alphaPinCaps.maxFetchedBytes + 1;
    expectError(
      fetchedBytes,
      "snapshotPolicy.maxFetchedBytes exceeds alpha cap",
    );

    const previewRows = draft();
    record(previewRows.snapshotPolicy).previewRows =
      alphaPinCaps.previewRows + 1;
    expectError(
      previewRows,
      "snapshotPolicy.previewRows exceeds alpha cap",
    );

    const rowCount = draft();
    rowCount.declaredRowCount = alphaPinCaps.maxRows + 1;
    expectError(
      rowCount,
      "declaredRowCount exceeds snapshotPolicy.maxRows",
    );
  });

  it("rejects source mismatch and unknown manifest fields", () => {
    const mismatch = draft();
    mismatch.accessKind = "static-url";
    expectError(
      mismatch,
      "source.kind does not match accessKind",
    );

    const unknown = draft();
    unknown.token = "secret";
    expectError(
      unknown,
      "Catalog Entry has unknown field token",
    );
  });
});
