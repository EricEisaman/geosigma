import { describe, expect, it } from "vitest";
import { decodeNaturalEarth } from "./natural-earth";

const topology = {
  type: "Topology",
  transform: { scale: [1, 1], translate: [0, 0] },
  objects: {
    countries: {
      type: "GeometryCollection",
      geometries: [
        {
          type: "Polygon",
          arcs: [[0]],
          properties: {
            NAME: "Testland",
            NAME_LONG: "Republic of Testland",
            ISO_A3: "TST",
            CONTINENT: "Testia",
            LABEL_X: 3,
            LABEL_Y: 3,
          },
        },
      ],
    },
    places: {
      type: "GeometryCollection",
      geometries: [
        {
          type: "Point",
          coordinates: [3, 4],
          properties: {
            NAME: "Testville",
            NAMEASCII: "Testville",
            ADM0NAME: "Testland",
            POP_MAX: 12345,
            SCALERANK: 4,
          },
        },
      ],
    },
  },
  arcs: [[[0, 0], [10, 0], [-10, 10], [0, -10]]],
};

describe("decodeNaturalEarth", () => {
  it("triangulates countries and reads names", () => {
    const result = decodeNaturalEarth({ topology });
    expect(result.land.positions).toHaveLength(6);
    expect(result.land.indices).toHaveLength(3);
    expect(result.borders.indices).toHaveLength(6);
    expect(result.countries[0]?.name).toBe("Testland");
    expect(result.countries[0]?.isoA3).toBe("TST");
    expect(result.places[0]?.name).toBe("Testville");
    expect(result.places[0]?.lon).toBe(3);
    expect(result.places[0]?.lat).toBe(4);
  });

  it("rejects non-topology data", () => {
    expect(() => decodeNaturalEarth({ topology: {} })).toThrow(
      "Natural Earth data is not a topology.",
    );
  });
});
