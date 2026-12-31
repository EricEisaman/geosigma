import { describe, expect, it } from "vitest";
import {
  chooseClusterCount,
  clusterPoints,
} from "./kmeans";

const points = [
  { longitude: -101, latitude: 39 },
  { longitude: -100, latitude: 40 },
  { longitude: -99, latitude: 41 },
  { longitude: 99, latitude: -21 },
  { longitude: 100, latitude: -20 },
  { longitude: 101, latitude: -19 },
];

describe("k-means clustering", () => {
  it("chooses two clusters by Silhouette Score", () => {
    expect(chooseClusterCount(points, "silhouette")).toBe(2);
  });

  it("chooses two clusters by the Elbow Method", () => {
    expect(chooseClusterCount(points, "elbow")).toBe(2);
  });

  it("returns proportional cluster counts", () => {
    expect(
      clusterPoints(points, 2).map((cluster) => cluster.count),
    ).toEqual([3, 3]);
  });

  it("returns member indices for each cluster", () => {
    expect(
      clusterPoints(points, 2).map(
        (cluster) => cluster.memberIndices,
      ),
    ).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
  });
});
