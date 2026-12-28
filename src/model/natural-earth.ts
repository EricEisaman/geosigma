import earcut from "earcut";
import { feature } from "topojson-client";

export type LonLatGeometry = {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
};

export type CountryName = {
  readonly name: string;
  readonly nameLong: string;
  readonly isoA3: string;
  readonly continent: string;
  readonly labelLon: number;
  readonly labelLat: number;
};

export type PlaceName = {
  readonly name: string;
  readonly nameAscii: string;
  readonly country: string;
  readonly lon: number;
  readonly lat: number;
  readonly population: number;
  readonly scaleRank: number;
};

export type NaturalEarthBasemap = {
  readonly land: LonLatGeometry;
  readonly borders: LonLatGeometry;
  readonly countries: readonly CountryName[];
  readonly places: readonly PlaceName[];
};

export type NaturalEarthRequest = {
  readonly topology: unknown;
};

type Topology = Parameters<typeof feature>[0];
type Properties = Record<string, unknown>;

type Geometry = {
  readonly type: string;
  readonly coordinates?: unknown;
};

type Feature = {
  readonly properties: Properties | null;
  readonly geometry: Geometry | null;
};

type FeatureCollection = {
  readonly features: readonly Feature[];
};

type Ring = readonly (readonly number[])[];
type Polygon = readonly Ring[];

class GeometryBuilder {
  private readonly positions: number[] = [];
  private readonly indices: number[] = [];

  addVertex(lon: number, lat: number): number {
    const index = this.positions.length / 2;
    this.positions.push(lon, lat);
    return index;
  }

  addTriangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  addSegment(a: number, b: number): void {
    this.indices.push(a, b);
  }

  build(): LonLatGeometry {
    return {
      positions: Float32Array.from(this.positions),
      indices: Uint32Array.from(this.indices),
    };
  }
}

function isRecord(value: unknown): value is Properties {
  return typeof value === "object" && value !== null;
}

function asTopology(value: unknown): Topology {
  if (!isRecord(value) || value.type !== "Topology") {
    throw new Error("Natural Earth data is not a topology.");
  }
  const objects = value.objects;
  if (!isRecord(objects)) {
    throw new Error("Natural Earth topology has no objects.");
  }
  if (!isRecord(objects.countries)) {
    throw new Error("Natural Earth topology has no countries.");
  }
  if (!isRecord(objects.places)) {
    throw new Error("Natural Earth topology has no places.");
  }
  return value as unknown as Topology;
}

function featureCollection(
  topology: Topology,
  name: string,
): FeatureCollection {
  const result: unknown = feature(topology, name);
  if (!isRecord(result) || !Array.isArray(result.features)) {
    throw new Error(`Natural Earth ${name} is not a collection.`);
  }
  return result as unknown as FeatureCollection;
}

function text(properties: Properties | null, key: string): string {
  const value = properties?.[key];
  return typeof value === "string" ? value : "";
}

function number(properties: Properties | null, key: string): number {
  const value = properties?.[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : 0;
}

function polygonsOf(geometry: Geometry | null): readonly Polygon[] {
  if (geometry?.type === "Polygon") {
    return [geometry.coordinates as Polygon];
  }
  if (geometry?.type === "MultiPolygon") {
    return geometry.coordinates as readonly Polygon[];
  }
  return [];
}

function ringPoints(ring: Ring): readonly (readonly number[])[] {
  if (ring.length < 2) {
    return ring;
  }
  const first = ring[0] ?? [];
  const last = ring[ring.length - 1] ?? [];
  const closed = first[0] === last[0] && first[1] === last[1];
  return closed ? ring.slice(0, -1) : ring;
}

function addPolygon(
  land: GeometryBuilder,
  borders: GeometryBuilder,
  polygon: Polygon,
): void {
  const flat: number[] = [];
  const holes: number[] = [];
  const vertexIds: number[] = [];
  polygon.forEach((ring, ringIndex) => {
    const points = ringPoints(ring);
    if (points.length < 3) {
      return;
    }
    if (ringIndex > 0 && flat.length > 0) {
      holes.push(flat.length / 2);
    }
    const borderIds: number[] = [];
    for (const point of points) {
      const lon = point[0] ?? 0;
      const lat = point[1] ?? 0;
      flat.push(lon, lat);
      vertexIds.push(land.addVertex(lon, lat));
      borderIds.push(borders.addVertex(lon, lat));
    }
    borderIds.forEach((id, index) => {
      const nextIndex = (index + 1) % borderIds.length;
      const next = borderIds[nextIndex];
      const lon = points[index]?.[0] ?? 0;
      const nextLon = points[nextIndex]?.[0] ?? 0;
      if (next !== undefined && Math.abs(nextLon - lon) <= 180) {
        borders.addSegment(id, next);
      }
    });
  });
  const triangles = earcut(flat, holes, 2);
  for (let index = 0; index < triangles.length; index += 3) {
    const a = vertexIds[triangles[index] ?? -1];
    const b = vertexIds[triangles[index + 1] ?? -1];
    const c = vertexIds[triangles[index + 2] ?? -1];
    if (a !== undefined && b !== undefined && c !== undefined) {
      land.addTriangle(a, b, c);
    }
  }
}

function countryName(item: Feature): CountryName {
  const properties = item.properties;
  return {
    name: text(properties, "NAME"),
    nameLong: text(properties, "NAME_LONG"),
    isoA3: text(properties, "ISO_A3"),
    continent: text(properties, "CONTINENT"),
    labelLon: number(properties, "LABEL_X"),
    labelLat: number(properties, "LABEL_Y"),
  };
}

function placeName(item: Feature): PlaceName {
  const properties = item.properties;
  const coordinates = item.geometry?.coordinates;
  const point = Array.isArray(coordinates) ? coordinates : [];
  const lonValue: unknown = point[0];
  const latValue: unknown = point[1];
  return {
    name: text(properties, "NAME"),
    nameAscii: text(properties, "NAMEASCII"),
    country: text(properties, "ADM0NAME"),
    lon: typeof lonValue === "number"
      ? lonValue
      : number(properties, "LONGITUDE"),
    lat: typeof latValue === "number"
      ? latValue
      : number(properties, "LATITUDE"),
    population: number(properties, "POP_MAX"),
    scaleRank: number(properties, "SCALERANK"),
  };
}

export function decodeNaturalEarth(
  request: NaturalEarthRequest,
): NaturalEarthBasemap {
  const topology = asTopology(request.topology);
  const countryFeatures = featureCollection(topology, "countries");
  const placeFeatures = featureCollection(topology, "places");
  if (countryFeatures.features.length === 0) {
    throw new Error("Natural Earth countries are empty.");
  }
  if (placeFeatures.features.length === 0) {
    throw new Error("Natural Earth places are empty.");
  }
  const land = new GeometryBuilder();
  const borders = new GeometryBuilder();
  for (const item of countryFeatures.features) {
    for (const polygon of polygonsOf(item.geometry)) {
      addPolygon(land, borders, polygon);
    }
  }
  return {
    land: land.build(),
    borders: borders.build(),
    countries: countryFeatures.features.map(countryName),
    places: placeFeatures.features.map(placeName),
  };
}
