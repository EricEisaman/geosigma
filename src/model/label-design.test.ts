import { describe, expect, it } from "vitest";
import { createLabelCatalogue } from "./label-catalogue";
import {
  resolveLabelLayers,
  visibleResolvedLabels,
  type LabelLayerPayload,
} from "./label-design";

const catalogue = createLabelCatalogue(
  [{ name: "France", labelLon: 2, labelLat: 47 }],
  [
    {
      name: "Paris",
      lon: 2.35,
      lat: 48.85,
      scaleRank: 1,
      population: 2000000,
    },
  ],
);

describe("label design resolution", () => {
  it("shows all labels with no rules", () => {
    expect(
      visibleResolvedLabels(catalogue, [{ rules: [] }]).map(
        (label) => label.entry.name,
      ),
    ).toEqual(["France", "Paris"]);
  });

  it("hides by category", () => {
    const payload: LabelLayerPayload = {
      rules: [
        {
          id: "hide-places",
          action: "hide",
          selector: { kind: "category", category: "place" },
        },
      ],
    };
    expect(
      visibleResolvedLabels(catalogue, [payload]).map(
        (label) => label.entry.name,
      ),
    ).toEqual(["France"]);
  });

  it("show wins over hide across payloads", () => {
    const hide: LabelLayerPayload = {
      rules: [
        {
          id: "hide-places",
          action: "hide",
          selector: { kind: "category", category: "place" },
        },
      ],
    };
    const show: LabelLayerPayload = {
      rules: [
        {
          id: "show-paris",
          action: "show",
          selector: { kind: "nameIncludes", text: "paris" },
        },
      ],
    };
    expect(
      resolveLabelLayers(catalogue, [hide, show]).map(
        (label) => label.visible,
      ),
    ).toEqual([true, true]);
  });
});
