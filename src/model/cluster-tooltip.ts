const clusterTooltipTitles: Readonly<Record<string, string>> = {
  "datasette/global-power-plants": "Power Plants",
  "ourairports/airports": "Airports",
  "natural-earth/populated-places": "Populated Places",
  "ourairports/navaids": "Navigation Aids",
  "natural-earth/ports": "Ports",
  "natural-earth/elevation-points": "Elevation Points",
  "usgs/earthquakes-past-month": "Earthquakes",
  "nasa-eonet/open-point-events": "Natural Events",
  "jaxa-aw3d30/level-2-cog-tiles": "Elevation Tiles",
  "gbif/blue-whale-occurrences-2024-2026":
    "Blue Whale Sightings",
};

export function clusterTooltipTitle(
  catalogEntryId: string,
  sourceTitle: string,
): string {
  return clusterTooltipTitles[catalogEntryId] ?? sourceTitle;
}

export type ClusterTooltipMeanRow = {
  readonly field: string;
  readonly mean: number;
  readonly validCount: number;
  readonly clusterCount: number;
};

export function clusterTooltipMeanRows(
  fields: readonly string[],
  rows: readonly Readonly<Record<string, unknown>>[],
  memberIndices: readonly number[],
): readonly ClusterTooltipMeanRow[] {
  const meanRows: ClusterTooltipMeanRow[] = [];
  for (const field of fields) {
    let sum = 0;
    let validCount = 0;
    for (const index of memberIndices) {
      const value = rows[index]?.[field];
      if (typeof value === "number" && Number.isFinite(value)) {
        sum += value;
        validCount += 1;
      }
    }
    if (validCount > 0) {
      meanRows.push({
        field,
        mean: sum / validCount,
        validCount,
        clusterCount: memberIndices.length,
      });
    }
  }
  return meanRows;
}

export function formatClusterTooltipMean(value: number): string {
  if (value === 0) return "0";
  const options: Intl.NumberFormatOptions =
    Math.abs(value) >= 1
      ? { maximumFractionDigits: 2 }
      : { maximumSignificantDigits: 3 };
  return new Intl.NumberFormat("en-US", options).format(value);
}

export function clusterTooltipMeanText(
  row: ClusterTooltipMeanRow,
): string {
  const mean = formatClusterTooltipMean(row.mean);
  return row.validCount < row.clusterCount
    ? mean + " (n=" + row.validCount.toLocaleString("en-US") + ")"
    : mean;
}

export function clusterTooltipCountText(count: number): string {
  return (
    count.toLocaleString("en-US") +
    (count === 1 ? " point" : " points")
  );
}
