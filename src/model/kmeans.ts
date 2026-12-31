import type { ClusterMethod } from "./layer-project";

export type ClusterablePoint = {
  readonly longitude: number;
  readonly latitude: number;
};

export type PointCluster = {
  readonly longitude: number;
  readonly latitude: number;
  readonly count: number;
  readonly memberIndices: readonly number[];
};

type Vector = readonly [number, number, number];

type KMeansRun = {
  readonly centers: readonly Vector[];
  readonly assignments: readonly number[];
  readonly withinClusterSumOfSquares: number;
};

function toVector(point: ClusterablePoint): Vector {
  const longitude = (point.longitude * Math.PI) / 180;
  const latitude = (point.latitude * Math.PI) / 180;
  const ring = Math.cos(latitude);
  return [
    ring * Math.sin(longitude),
    Math.sin(latitude),
    -ring * Math.cos(longitude),
  ];
}

function fromVector(vector: Vector): ClusterablePoint {
  const length =
    Math.hypot(vector[0], vector[1], vector[2]) || 1;
  const x = vector[0] / length;
  const y = vector[1] / length;
  const z = vector[2] / length;
  return {
    longitude: (Math.atan2(x, -z) * 180) / Math.PI,
    latitude:
      (Math.asin(Math.min(1, Math.max(-1, y))) * 180) /
      Math.PI,
  };
}

function distanceSquared(a: Vector, b: Vector): number {
  const x = a[0] - b[0];
  const y = a[1] - b[1];
  const z = a[2] - b[2];
  return x * x + y * y + z * z;
}

function initialCenters(
  vectors: readonly Vector[],
  k: number,
): Vector[] {
  const first = vectors[0];
  if (first === undefined) return [];
  const centers: Vector[] = [first];
  while (centers.length < k) {
    let farthest = first;
    let farthestDistance = -1;
    for (const vector of vectors) {
      const nearest = Math.min(
        ...centers.map((center) =>
          distanceSquared(vector, center),
        ),
      );
      if (nearest > farthestDistance) {
        farthestDistance = nearest;
        farthest = vector;
      }
    }
    centers.push(farthest);
  }
  return centers;
}

function runKMeans(
  vectors: readonly Vector[],
  requestedK: number,
): KMeansRun {
  const k = Math.min(
    Math.max(1, Math.floor(requestedK)),
    vectors.length,
  );
  let centers = initialCenters(vectors, k);
  let assignments: number[] = vectors.map(() => -1);
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const nextAssignments = vectors.map((vector) => {
      let bestIndex = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      centers.forEach((center, index) => {
        const distance = distanceSquared(vector, center);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = index;
        }
      });
      return bestIndex;
    });
    const sums = centers.map(
      (): [number, number, number, number] => [0, 0, 0, 0],
    );
    vectors.forEach((vector, index) => {
      const assignment = nextAssignments[index] ?? 0;
      const sum = sums[assignment];
      if (sum === undefined) return;
      sum[0] += vector[0];
      sum[1] += vector[1];
      sum[2] += vector[2];
      sum[3] += 1;
    });
    const nextCenters = sums.map((sum, index) => {
      if (sum[3] > 0) {
        return [
          sum[0] / sum[3],
          sum[1] / sum[3],
          sum[2] / sum[3],
        ] as Vector;
      }
      let farthest = vectors[0] ?? ([0, 1, 0] as Vector);
      let farthestDistance = -1;
      vectors.forEach((vector, vectorIndex) => {
        const center =
          centers[nextAssignments[vectorIndex] ?? 0] ??
          farthest;
        const distance = distanceSquared(vector, center);
        if (distance > farthestDistance) {
          farthestDistance = distance;
          farthest = vector;
        }
      });
      return centers[index] === farthest
        ? farthest
        : farthest;
    });
    const unchanged = nextAssignments.every(
      (assignment, index) => assignment === assignments[index],
    );
    assignments = nextAssignments;
    centers = nextCenters;
    if (unchanged) break;
  }
  const withinClusterSumOfSquares = vectors.reduce(
    (total, vector, index) => {
      const center = centers[assignments[index] ?? 0];
      return (
        total +
        (center === undefined
          ? 0
          : distanceSquared(vector, center))
      );
    },
    0,
  );
  return {
    centers,
    assignments,
    withinClusterSumOfSquares,
  };
}

function sampledPoints(
  points: readonly ClusterablePoint[],
  maximum: number,
): readonly ClusterablePoint[] {
  if (points.length <= maximum) return points;
  const step = points.length / maximum;
  return Array.from({ length: maximum }, (_, index) => {
    const point = points[Math.floor(index * step)];
    if (point === undefined) {
      throw new Error("Cluster sample index is out of range.");
    }
    return point;
  });
}

function elbowClusterCount(
  points: readonly ClusterablePoint[],
): number {
  const maximumK = Math.min(12, points.length);
  if (maximumK <= 2) return maximumK;
  const vectors = points.map(toVector);
  const scores = Array.from(
    { length: maximumK },
    (_, index) =>
      runKMeans(vectors, index + 1)
        .withinClusterSumOfSquares,
  );
  const first = scores[0] ?? 0;
  const last = scores[scores.length - 1] ?? 0;
  if (first === last) return 1;
  let bestK = 1;
  let bestDistance = -1;
  scores.forEach((score, index) => {
    const x = index / (maximumK - 1);
    const y = (score - last) / (first - last);
    const distance = 1 - x - y;
    if (distance > bestDistance) {
      bestDistance = distance;
      bestK = index + 1;
    }
  });
  return bestK;
}

function silhouetteClusterCount(
  points: readonly ClusterablePoint[],
): number {
  if (points.length <= 2) return points.length;
  const vectors = points.map(toVector);
  const distances = vectors.map((a) =>
    vectors.map((b) => Math.sqrt(distanceSquared(a, b))),
  );
  const maximumK = Math.min(12, points.length - 1);
  let bestK = 2;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let k = 2; k <= maximumK; k += 1) {
    const run = runKMeans(vectors, k);
    const members = Array.from(
      { length: k },
      (): number[] => [],
    );
    run.assignments.forEach((assignment, index) => {
      members[assignment]?.push(index);
    });
    let total = 0;
    vectors.forEach((_, index) => {
      const own = run.assignments[index] ?? 0;
      const ownMembers = members[own] ?? [];
      if (ownMembers.length <= 1) return;
      const meanDistance = (
        indexes: readonly number[],
      ): number =>
        indexes.reduce(
          (sum, other) =>
            sum + (distances[index]?.[other] ?? 0),
          0,
        ) / indexes.length;
      const a = meanDistance(
        ownMembers.filter((other) => other !== index),
      );
      let b = Number.POSITIVE_INFINITY;
      members.forEach((indexes, cluster) => {
        if (cluster === own || indexes.length === 0) return;
        b = Math.min(b, meanDistance(indexes));
      });
      const denominator = Math.max(a, b);
      total += denominator === 0 ? 0 : (b - a) / denominator;
    });
    const score = total / vectors.length;
    if (score > bestScore) {
      bestScore = score;
      bestK = k;
    }
  }
  return bestK;
}

export function chooseClusterCount(
  points: readonly ClusterablePoint[],
  method: ClusterMethod,
): number {
  if (points.length === 0) return 0;
  const sample = sampledPoints(points, 700);
  return method === "elbow"
    ? elbowClusterCount(sample)
    : silhouetteClusterCount(sample);
}

export function clusterPoints(
  points: readonly ClusterablePoint[],
  requestedK: number,
): readonly PointCluster[] {
  if (points.length === 0) return [];
  const vectors = points.map(toVector);
  const run = runKMeans(vectors, requestedK);
  const memberIndices = run.centers.map((): number[] => []);
  run.assignments.forEach((assignment, index) => {
    memberIndices[assignment]?.push(index);
  });
  return run.centers
    .map((center, index) => {
      const members = memberIndices[index] ?? [];
      return {
        ...fromVector(center),
        count: members.length,
        memberIndices: members,
      };
    })
    .filter((cluster) => cluster.count > 0)
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.longitude - b.longitude ||
        a.latitude - b.latitude,
    );
}
