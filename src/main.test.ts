import { describe, expect, it } from "vitest";
import mainSource from "./main.ts?raw";

describe("composition root", () => {
  it("renders the shell into app", () => {
    expect(mainSource).toContain("renderShell");
    expect(mainSource).toContain("app");
  });
  it("imports the shell stylesheet", () => {
    expect(mainSource).toContain("shell.css");
  });

  it("drives shell state from the FSM", () => {
    expect(mainSource).toContain("new Fsm");
    expect(mainSource).toContain("subscribe");
  });
  it("wires the fullscreen control", () => {
    expect(mainSource).toContain("fullscreen");
    expect(mainSource).toContain("click");
    expect(mainSource).toContain(
      "toggle-data-fullscreen",
    );
    expect(mainSource).toContain("data-root");
  });

  it("syncs preview mode and has no basemap controls", () => {
    expect(mainSource).toContain(
      '      if (field === "preview-mode") {\n' +
      "        dispatchDesigner(\n" +
      "          setPreviewMode(designerModel, target.checked),\n" +
      "        );\n" +
      "        syncDatasetPoints();",
    );
    expect(mainSource).not.toContain("basemap-kind");
    expect(mainSource).not.toContain("basemap-style");
    expect(mainSource).not.toContain("setBaseMap");
  });

  it("wires the project catalog", () => {
    expect(mainSource).toContain("project-catalog.css");
    expect(mainSource).toContain("project-catalog-root");
    expect(mainSource).toContain(
      "renderProjectCatalogRoot();",
    );
    expect(mainSource).toContain("wireProjectCatalog();");
    expect(mainSource).toContain(
      "void loadProjectCatalog();",
    );
    expect(mainSource).toContain(
      "fetchProjectCatalogIndex",
    );
    expect(mainSource).toContain(
      "fetchProjectCatalogRestore",
    );
    expect(mainSource).toContain(
      '"retry-project-catalog"',
    );
    expect(mainSource).toContain(
      '"open-catalog-project"',
    );
    expect(mainSource).toContain(
      '{ kind: "catalog", hash: currentHash }',
    );
  });
});
