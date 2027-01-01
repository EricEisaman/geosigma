import { describe, expect, it } from "vitest";
import {
  renderProjectCatalog,
  type ProjectCatalogViewEntry,
  type ProjectCatalogViewModel,
} from "./project-catalog-view";

const entry: ProjectCatalogViewEntry = {
  id: "big-power",
  name: "Big <Power>",
  description: "Power plants & infrastructure.",
  tags: ["energy", "<plants>"],
  layerCount: 8,
  datasetLayerCount: 8,
  totalPointCount: 24099,
  layerNames: ["U.S. <Power Plants>"],
  updatedAt: "2027-01-01T15:23:58.109Z",
  available: true,
  unavailableReason: null,
};

const vm: ProjectCatalogViewModel = {
  status: "ready",
  description: "Published GeoSigma projects.",
  entries: [entry],
  skippedCount: 0,
  error: null,
  notice: null,
  openingEntryId: null,
  openingStatus: null,
};

describe("project catalog view", () => {
  it("renders loading and error states", () => {
    const loading = renderProjectCatalog({
      ...vm,
      status: "loading",
      entries: [],
    });
    expect(loading).toContain(
      "Loading project catalog...",
    );
    expect(loading).toContain('role="status"');

    const error = renderProjectCatalog({
      ...vm,
      status: "error",
      entries: [],
      error: "Catalog <failed>.",
    });
    expect(error).toContain("Catalog &lt;failed&gt;.");
    expect(error).not.toContain("Catalog <failed>.");
    expect(error).toContain('role="alert"');
    expect(error).toContain(
      'data-action="retry-project-catalog"',
    );
    expect(error).toContain(">Retry</button>");
  });

  it("renders an escaped project card", () => {
    const html = renderProjectCatalog(vm);
    expect(html).toContain("Published GeoSigma projects.");
    expect(html).toContain("Big &lt;Power&gt;");
    expect(html).not.toContain("Big <Power>");
    expect(html).toContain(
      "Power plants &amp; infrastructure.",
    );
    expect(html).toContain("<dd>8</dd>");
    expect(html).toContain("<dd>24,099</dd>");
    expect(html).toContain("<dd>2027-01-01</dd>");
    expect(html).toContain("<li>energy</li>");
    expect(html).toContain("<li>&lt;plants&gt;</li>");
    expect(html).toContain("Layer names");
    expect(html).toContain(
      "<li>U.S. &lt;Power Plants&gt;</li>",
    );
    expect(html).toContain(
      'data-action="open-catalog-project"',
    );
    expect(html).toContain('data-id="big-power"');
    expect(html).toContain(">Open in Designer</button>");
    expect(html).not.toContain("disabled");
  });

  it("renders unavailable, notice, and skipped entries", () => {
    const html = renderProjectCatalog({
      ...vm,
      entries: [
        {
          ...entry,
          available: false,
          unavailableReason:
            "Artifact schema version is not supported.",
        },
      ],
      skippedCount: 2,
      notice: "Save or discard the current draft.",
    });
    expect(html).toContain(
      "Save or discard the current draft.",
    );
    expect(html).toContain(
      "Artifact schema version is not supported.",
    );
    expect(html).toContain(">Unavailable</button>");
    expect(html).toContain("disabled");
    expect(html).toContain(
      "2 catalog entries were skipped",
    );
  });

  it("disables opening while a project opens", () => {
    const html = renderProjectCatalog({
      ...vm,
      openingEntryId: entry.id,
      openingStatus: "Restoring 8 dataset layers...",
    });
    expect(html).toContain(
      "Restoring 8 dataset layers...",
    );
    expect(html).toContain(">Opening...</button>");
    expect(html).toContain("disabled");
    expect(html).not.toContain(
      ">Open in Designer</button>",
    );
  });

  it("renders an empty catalog", () => {
    const html = renderProjectCatalog({
      ...vm,
      entries: [],
    });
    expect(html).toContain(
      "No published projects are available yet.",
    );
  });
});
