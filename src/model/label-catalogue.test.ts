import { describe, expect, it } from "vitest";
import {
  allLabelsVisible,
  createLabelCatalogue,
  hideLabel,
  hideLabelCategory,
  toggleLabel,
  visibleLabels,
} from "./label-catalogue";

const catalogue = createLabelCatalogue(
  [
    {
      name: "United States of America",
      labelLon: -98,
      labelLat: 39,
    },
    { name: "Mexico", labelLon: -102, labelLat: 23 },
  ],
  [
    {
      name: "Denver",
      lon: -105,
      lat: 39.7,
      scaleRank: 2,
      population: 700000,
    },
    {
      name: "Houston",
      lon: -95.4,
      lat: 29.8,
      scaleRank: 1,
      population: 2300000,
    },
  ],
);

describe("label catalogue", () => {
  it("catalogues labels by category and id", () => {
    expect(catalogue.entries).toHaveLength(4);
    expect(catalogue.byCategory.country).toHaveLength(2);
    expect(catalogue.byCategory.place).toHaveLength(2);
    expect(
      catalogue.byId.get(
        "country:0:united-states-of-america",
      )?.name,
    ).toBe("United States of America");
  });

  it("hides and toggles a specific label", () => {
    const hidden = hideLabel(
      allLabelsVisible,
      "place:0:denver",
    );
    expect(
      visibleLabels(catalogue, hidden).map(
        (entry) => entry.name,
      ),
    ).not.toContain("Denver");
    expect(
      visibleLabels(
        catalogue,
        toggleLabel(hidden, "place:0:denver"),
      ).map((entry) => entry.name),
    ).toContain("Denver");
  });

  it("hides a whole category", () => {
    const hidden = hideLabelCategory(
      allLabelsVisible,
      "country",
    );
    expect(
      visibleLabels(catalogue, hidden).map(
        (entry) => entry.category,
      ),
    ).toEqual(["place", "place"]);
  });
});
