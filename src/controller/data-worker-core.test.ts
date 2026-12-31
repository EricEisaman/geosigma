import { describe, expect, it } from "vitest";
import { globalPowerPlantsCatalogEntry } from "../model/data-catalog";
import {
  buildSnapshotInWorker,
  handleDataWorkerRequest,
  sha256Hex,
  type SnapshotBuildPayload,
} from "./data-worker-core";

const entry = globalPowerPlantsCatalogEntry;

function row(index: number): Record<string, unknown> {
  return {
    gppd_idnr: "GPP" + String(index),
    name: "Plant " + String(index),
    country: "US",
    country_long: "United States",
    capacity_mw: 100 + index,
    latitude: 44 + index / 1000,
    longitude: -70 - index / 1000,
    primary_fuel: "Solar",
    commissioning_year: 2020,
    owner: "Owner",
    source: "Source",
    url: "https://example.com",
    year_of_capacity_data: 2024,
    estimated_generation_gwh: 10.5,
  };
}

function payload(
  overrides: Partial<SnapshotBuildPayload> = {},
): SnapshotBuildPayload {
  return {
    entry,
    id: "snapshot-1",
    fetchedAt: "2026-12-30T18:00:00Z",
    fetchedBytes: 1234,
    rows: [row(1), row(2)],
    explorationFilters: [
      {
        field: "primary_fuel",
        operator: "exact",
        value: "Solar",
      },
    ],
    ...overrides,
  };
}

describe("data worker Snapshot build", () => {
  it("hashes canonical schema, rows, and geometry", async () => {
    let hashInput = "";
    const artifact = await buildSnapshotInWorker(
      payload(),
      async (text) => {
        hashInput = text;
        return "a".repeat(64);
      },
    );
    expect(artifact.id).toBe("snapshot-1");
    expect(artifact.featureCount).toBe(2);
    expect(artifact.contentHash).toBe("a".repeat(64));
    expect(
      artifact.provenance.explorationFilters,
    ).toHaveLength(1);
    expect(hashInput.startsWith('{"geometry":')).toBe(true);
    expect(hashInput).toContain('"primary_fuel":"Solar"');
    expect(hashInput).toContain('"schema":');
  });

  it("computes SHA-256 hex with Web Crypto", async () => {
    await expect(sha256Hex("abc")).resolves.toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("rejects invalid Catalog Entry and rows", async () => {
    await expect(
      buildSnapshotInWorker(
        payload({
          entry: { ...entry, catalogEntryId: "bad id" },
        }),
        async () => "a".repeat(64),
      ),
    ).rejects.toThrow("catalogEntryId");

    await expect(
      buildSnapshotInWorker(
        payload({
          rows: [{ ...row(1), latitude: "44" }],
        }),
        async () => "a".repeat(64),
      ),
    ).rejects.toThrow();
  });

  it("handles worker request envelopes explicitly", async () => {
    const ok = await handleDataWorkerRequest(
      {
        id: 7,
        kind: "build-snapshot",
        payload: payload(),
      },
      async () => "b".repeat(64),
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.id).toBe(7);
      expect(ok.result.contentHash).toBe("b".repeat(64));
    }

    const unknown = await handleDataWorkerRequest({
      id: 8,
      kind: "nope",
      payload: {},
    });
    expect(unknown).toEqual({
      id: 8,
      ok: false,
      error: "Unknown data worker request: nope",
    });
  });
});
