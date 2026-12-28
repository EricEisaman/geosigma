import { createHash } from "node:crypto";
import { mkdir, writeFile } from
  "node:fs/promises";
import { join } from "node:path";
import { topology } from "topojson-server";

const BASE =
  "https://raw.githubusercontent.com/" +
  "nvkelso/natural-earth-vector/master/geojson";
const QUANTIZATION = 100000;
const SOURCES = [
  {
    name: "countries",
    file: "ne_50m_admin_0_countries.geojson",
    keep: [
      "NAME", "NAME_LONG", "NAME_EN",
      "ISO_A3", "CONTINENT", "LABEL_X",
      "LABEL_Y", "MIN_LABEL", "MAX_LABEL",
    ],
  },
  {
    name: "places",
    file: "ne_50m_populated_places.geojson",
    keep: [
      "NAME", "NAMEASCII", "ADM0NAME",
      "ADM0_A3", "LATITUDE", "LONGITUDE",
      "POP_MAX", "SCALERANK", "LABELRANK",
      "MIN_ZOOM", "ADM0CAP",
    ],
  },
];

function sha256(bytes) {
  return createHash("sha256")
    .update(bytes)
    .digest("hex");
}

function usage() {
  console.error(
    "usage: natural-earth.mjs [output-dir]");
  process.exit(2);
}

function trimFeature(feature, keep) {
  if (!feature.geometry) {
    throw new Error("feature has no geometry");
  }
  const properties = {};
  for (const key of keep) {
    if (key in feature.properties) {
      properties[key] = feature.properties[key];
    }
  }
  return {
    type: "Feature",
    properties,
    geometry: feature.geometry,
  };
}

async function fetchSource(source) {
  const url = BASE + "/" + source.file;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      "fetch failed " + response.status +
      " " + url);
  }
  const bytes = Buffer.from(
    await response.arrayBuffer());
  const data = JSON.parse(bytes.toString("utf8"));
  if (data.type !== "FeatureCollection") {
    throw new Error(source.file + " not GeoJSON");
  }
  const features = data.features.map(
    (feature) => trimFeature(feature, source.keep));
  return {
    collection: {
      type: "FeatureCollection",
      features,
    },
    record: {
      name: source.name,
      url,
      bytes: bytes.length,
      sha256: sha256(bytes),
      features: features.length,
      keep: source.keep,
    },
  };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1) usage();
  const outDir = args[0] ?? "public/basemap";
  const fetched = [];
  for (const source of SOURCES) {
    fetched.push(await fetchSource(source));
  }
  const objects = {};
  for (let i = 0; i < SOURCES.length; i++) {
    objects[SOURCES[i].name] =
      fetched[i].collection;
  }
  const topo = topology(objects, QUANTIZATION);
  const text = JSON.stringify(topo) + "\n";
  const bytes = Buffer.from(text, "utf8");
  await mkdir(outDir, { recursive: true });
  const topoFile = "natural-earth.topojson";
  await writeFile(join(outDir, topoFile), bytes);
  const provenance = {
    generatedAt: new Date().toISOString(),
    quantization: QUANTIZATION,
    sources: fetched.map((item) => item.record),
    output: {
      file: topoFile,
      bytes: bytes.length,
      sha256: sha256(bytes),
    },
  };
  const provFile =
    "natural-earth.provenance.json";
  const provText =
    JSON.stringify(provenance, null, 2) + "\n";
  await writeFile(
    join(outDir, provFile), provText);
  for (const item of fetched) {
    console.log(item.record.name,
      item.record.features, "features",
      item.record.bytes, "source-bytes");
  }
  console.log(topoFile, bytes.length, "bytes");
  console.log(provFile, provText.length, "bytes");
}

await main();
