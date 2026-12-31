import { readFileSync, writeFileSync } from "node:fs";
import {
  payloadLineLimit,
  contentLineLimit,
  lineLengthLimit,
} from "./limits.mjs";

const [mode, file, a, b] = process.argv.slice(2);
const modes = [
  "append", "create", "insert",
  "replace", "delete",
];
if (!modes.includes(mode) || !file) {
  console.error("usage: edit mode file [a] [b]");
  process.exit(2);
}

function linesOf(text) {
  if (text === "") return [];
  const body = text.endsWith("\n")
    ? text.slice(0, -1) : text;
  return body.split("\n");
}

const before = mode === "create"
  ? [] : linesOf(readFileSync(file, "utf8"));
const input = mode === "delete"
  ? [] : linesOf(readFileSync(0, "utf8"));
const start = Number(a);
const end = Number(b);
let after;
let first;
let last;

if (mode === "create") {
  after = input;
  first = 1;
  last = input.length;
} else if (mode === "append") {
  after = [...before, ...input];
  first = before.length + 1;
  last = after.length;
} else if (mode === "insert") {
  after = [
    ...before.slice(0, start),
    ...input,
    ...before.slice(start),
  ];
  first = start + 1;
  last = start + input.length;
} else if (mode === "replace") {
  after = [
    ...before.slice(0, start - 1),
    ...input,
    ...before.slice(end),
  ];
  first = start;
  last = start + input.length - 1;
} else {
  after = [
    ...before.slice(0, start - 1),
    ...before.slice(end),
  ];
  first = Math.max(1, start - 2);
  last = Math.min(after.length, start + 2);
}

writeFileSync(file, after.join("\n") + "\n");
const bad = after
  .map((line, i) => [line, i + 1])
  .filter(([line]) => /T[O]DO|F[I]XME|X{3}/.test(line))
  .map(([, n]) => n);
let maxLine = 0;
let maxAt = 0;
after.forEach((line, i) => {
  if (line.length > maxLine) {
    maxLine = line.length;
    maxAt = i + 1;
  }
});
console.log(`file: ${file}`);
console.log(`lines: ${after.length}`);
console.log(`max-line: ${maxAt} ${maxLine}`);
console.log(
  `limits: payload ${payloadLineLimit}` +
  ` content ${contentLineLimit}` +
  ` line ${lineLengthLimit}`,
);
console.log(`content-lines: ${input.length}`);
console.log(
  `payload-lines-estimate: ${input.length + 2}`,
);
console.log(
  `placeholder-lines: ${bad.join(",") || "none"}`,
);
for (let n = first; n <= last; n += 1) {
  console.log(`${n}: ${after[n - 1]}`);
}
