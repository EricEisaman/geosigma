export type OsmTile = {
  readonly z: number;
  readonly x: number;
  readonly y: number;
};

export type TileBounds = {
  readonly west: number;
  readonly east: number;
  readonly north: number;
  readonly south: number;
};

export const OSM_ATTRIBUTION =
  "© OpenStreetMap contributors © CARTO";

export const OSM_TILE_TEMPLATE =
  "https://basemaps.cartocdn.com/rastertiles/" +
  "voyager/{z}/{x}/{y}.png";

export function osmTileTemplate(
  apiKey?: string,
): string {
  if (!apiKey) return OSM_TILE_TEMPLATE;
  return (
    OSM_TILE_TEMPLATE +
    "?key=" +
    encodeURIComponent(apiKey)
  );
}

export function zoomForCameraRadius(
  radius: number,
): number {
  if (radius > 4.2) return 2;
  if (radius > 3.0) return 3;
  return 4;
}

const MAX_LATITUDE = 85.05112878;

function clamp(
  value: number,
  min: number,
  max: number,
): number {
  return Math.min(max, Math.max(min, value));
}

export function lonLatToTile(
  lon: number,
  lat: number,
  z: number,
): OsmTile {
  const n = 2 ** z;
  const clampedLat = clamp(
    lat,
    -MAX_LATITUDE,
    MAX_LATITUDE,
  );
  const latRad = (clampedLat * Math.PI) / 180;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(
    ((1 -
      Math.log(
        Math.tan(latRad) + 1 / Math.cos(latRad),
      ) /
        Math.PI) /
      2) *
      n,
  );
  return {
    z,
    x: clamp(x, 0, n - 1),
    y: clamp(y, 0, n - 1),
  };
}

export function tileBounds(tile: OsmTile): TileBounds {
  const n = 2 ** tile.z;
  const west = (tile.x / n) * 360 - 180;
  const east = ((tile.x + 1) / n) * 360 - 180;
  const latOf = (y: number): number =>
    (Math.atan(
      Math.sinh(Math.PI * (1 - (2 * y) / n)),
    ) *
      180) /
    Math.PI;
  return {
    west,
    east,
    north: latOf(tile.y),
    south: latOf(tile.y + 1),
  };
}

export function tileKey(tile: OsmTile): string {
  return `${tile.z}/${tile.x}/${tile.y}`;
}

export function tileUrl(
  tile: OsmTile,
  template: string = OSM_TILE_TEMPLATE,
): string {
  return template
    .replace("{z}", String(tile.z))
    .replace("{x}", String(tile.x))
    .replace("{y}", String(tile.y));
}

export type TilePatch = OsmTile &
  TileBounds & {
    readonly key: string;
  };

export function patchZoomForCameraRadius(
  radius: number,
): number {
  if (radius > 2.6) return 6;
  if (radius > 2.1) return 7;
  return 8;
}

export function tilesAround(
  lon: number,
  lat: number,
  z: number,
  radius: number,
): readonly OsmTile[] {
  const center = lonLatToTile(lon, lat, z);
  const n = 2 ** z;
  const byKey = new Map<string, OsmTile>();
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const y = center.y + dy;
      if (y < 0 || y >= n) continue;
      const x = (((center.x + dx) % n) + n) % n;
      const tile = { z, x, y };
      byKey.set(tileKey(tile), tile);
    }
  }
  return [...byKey.values()].sort(
    (a, b) => a.y - b.y || a.x - b.x,
  );
}

export function tilePatchesAround(
  lon: number,
  lat: number,
  z: number,
  radius: number,
): readonly TilePatch[] {
  return tilesAround(lon, lat, z, radius).map(
    (tile) => ({
      ...tile,
      ...tileBounds(tile),
      key: tileKey(tile),
    }),
  );
}
