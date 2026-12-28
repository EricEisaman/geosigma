import { describe, expect, it } from "vitest";

const raw = import.meta.glob("./**/*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const sources = Object.entries(raw).filter(
  ([path]) => !path.endsWith(".test.ts"),
);

function importsOf(source: string): string[] {
  const pattern = /(?:from\s+|import\s*\(\s*)["\x27]([^"\x27]+)["\x27]/g;
  return [...source.matchAll(pattern)].map(
    (match) => match[1] ?? "",
  );
}

function layerOf(path: string): string {
  return path.split("/")[1] ?? "";
}
function segmentViolations(from: string, names: string[]) {
  const bad: string[] = [];
  for (const [path, source] of sources) {
    if (layerOf(path) !== from) continue;
    for (const spec of importsOf(source)) {
      const parts = spec.split("/");
      const hit = names.some((n) => parts.includes(n));
      if (hit) bad.push(path + " imports " + spec);
    }
  }
  return bad;
}

function packageViolations(names: string[]) {
  const bad: string[] = [];
  for (const [path, source] of sources) {
    for (const spec of importsOf(source)) {
      const hit = names.some((n) => spec.startsWith(n));
      if (hit) bad.push(path + " imports " + spec);
    }
  }
  return bad;
}

function textViolations(from: string, names: string[]) {
  const bad: string[] = [];
  for (const [path, source] of sources) {
    if (from && layerOf(path) !== from) continue;
    for (const name of names) {
      if (source.includes(name)) bad.push(path + ": " + name);
    }
  }
  return bad;
}

describe("architecture", () => {
  it("keeps Model independent", () => {
    const names = ["view", "controller", "@babylonjs"];
    expect(segmentViolations("model", names)).toEqual([]);
  });
  it("keeps View passive", () => {
    const names = ["model", "controller"];
    expect(segmentViolations("view", names)).toEqual([]);
  });
  it("keeps Controller off View", () => {
    const bad = segmentViolations("controller", ["view"]);
    expect(bad).toEqual([]);
  });
  it("bans Three and timeout APIs", () => {
    expect(packageViolations(["three"])).toEqual([]);
    const names = ["setTimeout", "setInterval"];
    expect(textViolations("", names)).toEqual([]);
  });
  it("keeps DOM out of Model", () => {
    const names = ["window", "document"];
    expect(textViolations("model", names)).toEqual([]);
  });
});
