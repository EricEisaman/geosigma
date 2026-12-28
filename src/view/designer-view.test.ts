import { describe, expect, it } from "vitest";
import {
  renderDesigner,
  type DesignerViewModel,
} from "./designer-view";

const vm: DesignerViewModel = {
  catalogue: [
    {
      id: "project-1",
      name: "Design <One>",
      updatedAt: "2026-12-28T00:00:00.000Z",
      active: true,
    },
  ],
  projectName: "Design <One>",
  baseMapKind: "osm",
  baseMapStyle: "voyager",
  draft: true,
  canUndo: true,
  canRedo: false,
  previewMode: true,
  layers: [
    {
      id: "labels-1",
      name: "Labels",
      kind: "labels",
      visible: true,
      opacity: 1,
      selected: true,
      supported: true,
      rules: [
        {
          id: "rule-1",
          action: "hide",
          text: "category place",
        },
      ],
    },
    {
      id: "future-1",
      name: "Future",
      kind: "future-plugin",
      visible: false,
      opacity: 0.5,
      selected: false,
      supported: false,
      rules: [],
    },
  ],
  storageStatus: "ready",
  storagePersisted: false,
  storageUsage: 1024,
  storageQuota: 1048576,
  warnings: ["Unknown OSM style preserved: future-style"],
  error: null,
  prompt: "save-or-discard",
};

describe("designer view", () => {
  it("renders fullscreen Designer controls and preview slot", () => {
    const html = renderDesigner(vm);
    expect(html).toContain('id="designer-app"');
    expect(html).toContain('id="designer-preview-slot"');
    expect(html).toContain('data-action="new-project"');
    expect(html).toContain('data-action="save-draft"');
    expect(html).toContain('data-field="import-project"');
    expect(html).toContain("Preview current layer only");
  });

  it("escapes names and marks unsupported layers", () => {
    const html = renderDesigner(vm);
    expect(html).toContain("Design &lt;One&gt;");
    expect(html).not.toContain("Design <One>");
    expect(html).toContain("future-plugin · unsupported");
  });

  it("shows draft prompt and eviction warning", () => {
    const html = renderDesigner(vm);
    expect(html).toContain(
      "Save or discard the draft before switching projects.",
    );
    expect(html).toContain("Browser storage is evictable.");
    expect(html).toContain("1.0 KB of 1.0 MB");
  });
});
