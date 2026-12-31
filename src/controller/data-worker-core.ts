import {
  validateCatalogEntry,
  type CatalogEntry,
} from "../model/data-catalog";
import {
  createSnapshotArtifact,
  snapshotHashInput,
  validateDatasetRows,
  type SnapshotArtifact,
} from "../model/dataset";
import type {
  WorkerRequest,
  WorkerResponse,
} from "./worker-protocol";

export type SnapshotBuildPayload = {
  readonly entry: CatalogEntry;
  readonly id: string;
  readonly fetchedAt: string;
  readonly fetchedBytes: number;
  readonly rows: unknown;
  readonly explorationFilters: unknown;
};

export type SnapshotBuildRequest = WorkerRequest<
  "build-snapshot",
  SnapshotBuildPayload
>;

export type SnapshotBuildResponse =
  WorkerResponse<SnapshotArtifact>;

export type Sha256Digest = (
  text: string,
) => Promise<string>;

export async function sha256Hex(
  text: string,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new Error(
      "Web Crypto SHA-256 is unavailable in this context.",
    );
  }
  const digest = await subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function buildSnapshotInWorker(
  payload: SnapshotBuildPayload,
  digest: Sha256Digest = sha256Hex,
): Promise<SnapshotArtifact> {
  const entryResult = validateCatalogEntry(payload.entry);
  if (!entryResult.ok) {
    throw new Error(entryResult.errors.join("; "));
  }
  const entry = entryResult.value;
  const rows = validateDatasetRows(entry, payload.rows);
  if (!rows.ok) {
    throw new Error(rows.errors.join("; "));
  }
  const contentHash = await digest(
    snapshotHashInput(entry.schema, rows.rows, entry.geometryField),
  );
  const artifact = createSnapshotArtifact(entry, {
    id: payload.id,
    fetchedAt: payload.fetchedAt,
    fetchedBytes: payload.fetchedBytes,
    rows: rows.rows,
    contentHash,
    explorationFilters: payload.explorationFilters,
  });
  if (!artifact.ok) {
    throw new Error(artifact.errors.join("; "));
  }
  return artifact.value;
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function requestId(value: unknown): number {
  return isRecord(value) &&
    typeof value.id === "number" &&
    Number.isInteger(value.id)
    ? value.id
    : 0;
}

function payloadFrom(value: unknown): SnapshotBuildPayload {
  if (!isRecord(value)) {
    throw new Error("Snapshot build payload must be an object");
  }
  if (
    typeof value.id !== "string" ||
    typeof value.fetchedAt !== "string" ||
    typeof value.fetchedBytes !== "number" ||
    !("entry" in value) ||
    !("rows" in value) ||
    !("explorationFilters" in value)
  ) {
    throw new Error("Snapshot build payload is invalid");
  }
  return {
    entry: value.entry as CatalogEntry,
    id: value.id,
    fetchedAt: value.fetchedAt,
    fetchedBytes: value.fetchedBytes,
    rows: value.rows,
    explorationFilters: value.explorationFilters,
  };
}

export async function handleDataWorkerRequest(
  value: unknown,
  digest: Sha256Digest = sha256Hex,
): Promise<SnapshotBuildResponse> {
  const id = requestId(value);
  try {
    if (!isRecord(value)) {
      throw new Error("Data worker request must be an object");
    }
    if (
      typeof value.id !== "number" ||
      !Number.isInteger(value.id)
    ) {
      throw new Error("Data worker request id is invalid");
    }
    if (value.kind !== "build-snapshot") {
      throw new Error(
        "Unknown data worker request: " + String(value.kind),
      );
    }
    const result = await buildSnapshotInWorker(
      payloadFrom(value.payload),
      digest,
    );
    return { id, ok: true, result };
  } catch (error) {
    return {
      id,
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Data worker request failed",
    };
  }
}
