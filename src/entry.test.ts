import { describe, expect, it } from "vitest";
import indexHtml from "../index.html?raw";

describe("entry", () => {
  it("loads the composition root", () => {
    expect(indexHtml).toContain("/src/main.ts");
  });
  it("contains no Three", () => {
    expect(indexHtml.toLowerCase()).not.toContain("three");
  });
});

describe("favicon", () => {
  it("links the svg favicon", () => {
    expect(indexHtml).toContain("favicon.svg");
    expect(indexHtml).toContain("image/svg+xml");
  });
  it("links the touch icon", () => {
    expect(indexHtml).toContain("apple-touch-icon");
  });
});
