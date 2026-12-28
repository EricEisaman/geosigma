import sharp from "sharp";
import { mkdirSync } from "node:fs";

const outDir = "public/screenshots";
mkdirSync(outDir, { recursive: true });

async function rect(w, h, color) {
  return sharp({ create: {
    width: w, height: h, channels: 4,
    background: color,
  } }).png().toBuffer();
}

async function icon(size) {
  return sharp("public/icon-512.png")
    .resize(size, size).png().toBuffer();
}

async function shot(name, w, h, parts) {
  const base = await rect(w, h, "#312450");
  const layers = parts.map((part) => ({
    input: part[0], left: part[1], top: part[2],
  }));
  const out = outDir + "/" + name;
  await sharp(base).composite(layers)
    .png().toFile(out);
  const meta = await sharp(out).metadata();
  console.log(out, meta.width, meta.height);
}

const accent = { r: 94, g: 66, b: 166, alpha: 0.6 };
const pink = { r: 183, g: 78, b: 145, alpha: 0.85 };
const pale = { r: 255, g: 255, b: 255, alpha: 0.75 };

await shot("wide-globe.png", 1280, 720, [
  [await rect(992, 720, accent), 288, 0],
  [await rect(288, 720, "#241a3d"), 0, 0],
  [await rect(150, 16, pale), 69, 190],
  [await rect(110, 10, pink), 89, 300],
  [await rect(110, 10, pale), 89, 350],
  [await rect(110, 10, pale), 89, 400],
  [await rect(110, 10, pale), 89, 450],
  [await rect(360, 34, pale), 420, 150],
  [await rect(520, 14, pale), 420, 220],
  [await icon(420), 720, 240],
]);

await shot("narrow-globe.png", 720, 1280, [
  [await rect(720, 1190, accent), 0, 90],
  [await rect(720, 90, "#241a3d"), 0, 0],
  [await rect(150, 16, pale), 40, 37],
  [await rect(90, 10, pink), 420, 40],
  [await rect(90, 10, pale), 540, 40],
  [await rect(360, 40, pale), 60, 180],
  [await rect(520, 16, pale), 60, 260],
  [await icon(520), 100, 420],
  [await rect(420, 14, pale), 60, 1040],
]);
