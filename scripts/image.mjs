import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const command = process.argv[2];
const source = process.argv[3];
const outputDir = process.argv[4];

async function query(path) {
  const meta = await sharp(path).metadata();
  console.log("file:", path);
  console.log("format:", meta.format);
  console.log("width:", meta.width);
  console.log("height:", meta.height);
  console.log("alpha:", meta.hasAlpha);
  console.log("density:", meta.density);
  console.log("space:", meta.space);
}

async function renderIcon(job, sourceWidth) {
  const size = job[0];
  const name = job[1];
  const flatten = job[2];
  const pad = job[3];
  const inner = size - pad * 2;
  const density = Math.ceil(
    144 * inner / sourceWidth,
  );
  let image = sharp(source, { density });
  image = image.resize(inner, inner);
  if (flatten) {
    image = image.flatten({
      background: "#312450",
    });
  }
  if (pad > 0) {
    image = image.extend({
      top: pad,
      bottom: pad,
      left: pad,
      right: pad,
      background: "#312450",
    });
  }
  const output = join(outputDir, name);
  await image.png({ compressionLevel: 9 })
    .toFile(output);
  await query(output);
}

async function favicons() {
  mkdirSync(outputDir, { recursive: true });
  const meta = await sharp(source).metadata();
  const jobs = [
    [16, "favicon-16.png", false, 0],
    [32, "favicon-32.png", false, 0],
    [180, "apple-touch-icon.png", true, 0],
    [192, "icon-192.png", false, 0],
    [512, "icon-512.png", false, 0],
    [512, "icon-maskable-512.png", true, 51],
  ];
  for (const job of jobs) {
    await renderIcon(job, meta.width);
  }
}

if (command === "query") {
  await query(source);
} else if (command === "favicons") {
  await favicons();
} else {
  console.error("usage: image query source");
  console.error("usage: image favicons src dir");
  process.exit(2);
}
