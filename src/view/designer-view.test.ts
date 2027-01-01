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
  draft: true,
  canUndo: true,
  canRedo: false,
  previewMode: true,
  canAddDatasetLayer: true,
  addingDatasetLayer: false,
  datasetCatalogLabel: "Global Power Plants · 12 filtered rows",
  shareStatus: null,
  layers: [
    {
      id: "notes-1",
      name: "Notes",
      kind: "notes-plugin",
      visible: true,
      opacity: 1,
      selected: true,
      supported: false,
      dataset: null,
    },
    {
      id: "future-1",
      name: "Future",
      kind: "future-plugin",
      visible: false,
      opacity: 0.5,
      selected: false,
      supported: false,
      dataset: null,
    },
  ],
  storageStatus: "ready",
  storagePersisted: false,
  storageWarningDismissed: false,
  storageUsage: 1024,
  storageQuota: 1048576,
  storageHtml:
    '<section aria-label="Storage">Storage panel</section>',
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
    expect(html).toContain("Storage panel");
    expect(html).toContain("Preview current layer only");
    expect(html).not.toContain('data-field="basemap-kind"');
    expect(html).not.toContain('data-field="basemap-style"');
    expect(html).not.toContain("Voyager");
    expect(html).not.toContain("Positron");
    expect(html).not.toContain("Dark Matter");
    expect(html).not.toContain("Label rules");
    expect(html).not.toContain("Hide places");
    expect(html).not.toContain("Show countries");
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
    expect(html).toContain(
      'data-action="dismiss-storage-warning"',
    );
    expect(html).toContain("1.0 KB of 1.0 MB");
  });

  it("hides the eviction warning after dismissal", () => {
    const html = renderDesigner({
      ...vm,
      storageWarningDismissed: true,
    });
    expect(html).not.toContain(
      "Browser storage is evictable.",
    );
  });
  it("renders Data Designer dataset Presentation controls", () => {
    const html = renderDesigner({
      ...vm,
      shareStatus: "Copy failed. Copy the URL manually.",
      layers: [
        {
          id: "dataset-1",
          name: "Power plants",
          kind: "dataset-catalog",
          visible: true,
          opacity: 1,
          selected: true,
          supported: true,
          dataset: {
            sourceTitle: "Global Power Plants",
            representedRowCount: 12,
            totalRowCount: 100,
            pointCount: 12,
            fields: ["name", "capacity_mw"],
            syncEnabled: true,
            color: "#00d4ff",
            tooltipsEnabled: false,
            tooltipFields: ["name"],
            clusteringEnabled: true,
            clusterMethod: "silhouette",
            automaticClusterCount: 3,
            clusterCount: 4,
            clusterCountOverride: 4,
            clusterVisualScale: 1.25,
          },
        },
      ],
    });
    expect(html).toContain("Data Designer");
    expect(html).not.toContain("Data Layer Designer");
    expect(html).toContain("Add layer from Dataset Catalog");
    expect(html).toContain("<h3>Presentation</h3>");
    expect(html).toContain('data-field="dataset-sync"');
    expect(html).toMatch(/data-field="dataset-sync"[^>]*checked/);
    expect(html).toContain("/> Sync</label>");
    expect(html.indexOf("dataset-sync")).toBeLessThan(
      html.indexOf("Data point color"),
    );
    expect(html).not.toContain("<h3>Inspector</h3>");
    expect(html).toContain('data-action="share-project"');
    expect(html).toContain("Copy failed. Copy the URL manually.");
    expect(html).toContain('type="color"');
    expect(html).toContain("Enable Tooltips");
    expect(html).toContain(
      "Selected numeric fields show means.",
    );
    expect(html).not.toMatch(
      /data-action="toggle-tooltips"[^>]*disabled/,
    );
    expect(html).not.toMatch(
      /data-field-name="capacity_mw"[^>]*disabled/,
    );
    expect(html).toContain("Tooltip fields");
    expect(html).toContain("capacity_mw");
    expect(html).toContain("Disable K-Means Clustering");
    expect(html).toContain("Elbow Method");
    expect(html).toContain("Silhouette Score");
    expect(html).toContain('data-action="cluster-count-down"');
    expect(html).toContain('data-action="cluster-count-up"');
    expect(html).toContain("K-Means Clustering Visual Scale");
  });

});
