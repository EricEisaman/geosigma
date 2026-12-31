import { readFileSync } from "node:fs";
import {
  payloadLineLimit,
  contentLineLimit,
  lineLengthLimit,
} from "./limits.mjs";

const path = process.argv[2];
const tailCount = Number(process.argv[3] ?? 12);

if (!path) {
  console.error("usage: verify-file path tail");
  process.exit(2);
}

const text = readFileSync(path, "utf8");
const lines = text.split("\n");
if (lines.at(-1) === "") lines.pop();

let maxLength = 0;
let maxLine = 0;
const placeholderLines = [];

lines.forEach((line, index) => {
  if (line.length > maxLength) {
    maxLength = line.length;
    maxLine = index + 1;
  }
  if (line.includes("STRIPPED")) {
    placeholderLines.push(index + 1);
  }
});

console.log("file:", path);
console.log("lines:", lines.length);
console.log("max-line:", maxLine, maxLength);
console.log(
  "limits: payload", payloadLineLimit,
  "content", contentLineLimit,
  "line", lineLengthLimit,
);
console.log(
  "placeholder-lines:",
  placeholderLines.join(",") || "none",
);

const start = Math.max(
  0,
  lines.length - tailCount,
);

lines.slice(start).forEach((line, index) => {
  const number = start + index + 1;
  console.log(number + ": " + line);
});
