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
  it("renders fullscreen icon control", () => {
    expect(html).toContain("toggle-fullscreen");
    expect(html).toContain("Toggle fullscreen");
    expect(html).toContain("viewBox");
    expect(html).toContain("M4 9V4h5");
  });
  it("escapes status text", () => {
    const vm = { state: "ready", status: "<b>bad</b>" };
    const alert = renderShell(vm);
    expect(alert).toContain("&lt;b&gt;bad&lt;/b&gt;");
    expect(alert).not.toContain("<b>bad</b>");
  });
});
