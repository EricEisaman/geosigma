import { describe, expect, it } from "vitest";
import { renderShell } from "./shell-view";

const html = renderShell({ state: "ready", status: null });

describe("shell view", () => {
  it("renders Hyperspace sidebar navigation", () => {
    expect(html).toContain(`id="sidebar"`);
    expect(html).toContain(`aria-label="Primary"`);
    expect(html).toContain(">Globe<");
    expect(html).toContain(">Layers<");
  });
  it("renders wrapper globe landmark", () => {
    expect(html).toContain(`id="wrapper"`);
    expect(html).toContain("<main");
    expect(html).toContain(`id="globe"`);
    expect(html).toContain(`aria-label="Globe"`);
    expect(html).toContain(`data-state="ready"`);
  });
  it("renders attribution footer", () => {
    expect(html).toContain(`id="footer"`);
    expect(html).toContain("OpenStreetMap");
    expect(html).toContain("ODbL");
  });
  it("renders separate fullscreen controls", () => {
    expect(html).toContain("globe-render");
    expect(html).toContain(
      "toggle-canvas-fullscreen");
    expect(html).toContain(
      "toggle-page-fullscreen");
    expect(html).toContain("fullscreen-icon");
  });
  it("escapes status text", () => {
    const vm = { state: "ready", status: "<b>bad</b>" };
    const alert = renderShell(vm);
    expect(alert).toContain("&lt;b&gt;bad&lt;/b&gt;");
    expect(alert).not.toContain("<b>bad</b>");
  });
});
