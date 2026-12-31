import { describe, expect, it } from "vitest";
import {
  clusterTooltipCountText,
  clusterTooltipMeanRows,
  clusterTooltipMeanText,
  clusterTooltipTitle,
  formatClusterTooltipMean,
} from "./cluster-tooltip";

describe("cluster tooltip title", () => {
  it("maps catalog entries to short clean names", () => {
    const titles = [
      ["datasette/global-power-plants", "Power Plants"],
      ["ourairports/airports", "Airports"],
      ["natural-earth/populated-places", "Populated Places"],
      ["ourairports/navaids", "Navigation Aids"],
      ["natural-earth/ports", "Ports"],
      ["natural-earth/elevation-points", "Elevation Points"],
      ["usgs/earthquakes-past-month", "Earthquakes"],
      ["nasa-eonet/open-point-events", "Natural Events"],
      ["jaxa-aw3d30/level-2-cog-tiles", "Elevation Tiles"],
      [
        "gbif/blue-whale-occurrences-2024-2026",
        "Blue Whale Sightings",
      ],
    ] as const;
    for (const [catalogEntryId, title] of titles) {
      expect(clusterTooltipTitle(catalogEntryId, "Raw")).toBe(title);
    }
  });

  it("falls back to the source title", () => {
    expect(
      clusterTooltipTitle("future/source", "Future Source"),
    ).toBe("Future Source");
  });
});

describe("cluster tooltip means", () => {
  it("averages selected finite numeric values in field order", () => {
    const rows = [
      { name: "A", capacity_mw: 10, depth: 0.25 },
      { name: "B", capacity_mw: 20, depth: 0.5 },
      { name: "C", capacity_mw: "30", depth: Number.NaN },
      {
        name: "D",
        capacity_mw: null,
        depth: Number.POSITIVE_INFINITY,
      },
    ];
    expect(
      clusterTooltipMeanRows(
        ["name", "capacity_mw", "depth"],
        rows,
        [0, 1, 2, 3],
      ),
    ).toEqual([
      {
        field: "capacity_mw",
        mean: 15,
        validCount: 2,
        clusterCount: 4,
      },
      {
        field: "depth",
        mean: 0.375,
        validCount: 2,
        clusterCount: 4,
      },
    ]);
  });

  it("omits fields with no valid numeric values", () => {
    expect(
      clusterTooltipMeanRows(
        ["name", "missing"],
        [{ name: "A" }],
        [0],
      ),
    ).toEqual([]);
  });

  it("formats means adaptively", () => {
    expect(formatClusterTooltipMean(0)).toBe("0");
    expect(formatClusterTooltipMean(1234.567)).toBe("1,234.57");
    expect(formatClusterTooltipMean(1.2)).toBe("1.2");
    expect(formatClusterTooltipMean(0.1234)).toBe("0.123");
    expect(formatClusterTooltipMean(0.00001234)).toBe("0.0000123");
    expect(formatClusterTooltipMean(-0.1234)).toBe("-0.123");
  });

  it("shows denominator only for partial valid values", () => {
    expect(
      clusterTooltipMeanText({
        field: "capacity_mw",
        mean: 15,
        validCount: 2,
        clusterCount: 4,
      }),
    ).toBe("15 (n=2)");
    expect(
      clusterTooltipMeanText({
        field: "capacity_mw",
        mean: 15,
        validCount: 4,
        clusterCount: 4,
      }),
    ).toBe("15");
  });

  it("formats cluster counts", () => {
    expect(clusterTooltipCountText(1)).toBe("1 point");
    expect(clusterTooltipCountText(1280)).toBe("1,280 points");
  });
});
