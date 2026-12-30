import { describe, expect, it } from "vitest";
import { globalPowerPlantsCatalogEntry } from "../model/data-catalog";
import type { SnapshotArtifact } from "../model/dataset";
import type { SnapshotBuildPayload } from "./data-worker-core";
import {
  DataWorkerClient,
  type DataWorkerLike,
} from "./data-worker-client";

class FakeWorker implements DataWorkerLike {
  readonly messages: unknown[] = [];
  listener:
    | ((event: MessageEvent<unknown>) => void)
    | null = null;
  terminated = false;

  postMessage(message: unknown): void {
    this.messages.push(message);
  }

  addEventListener(
    type: "message",
    listener: (event: MessageEvent<unknown>) => void,
  ): void {
    if (type === "message") this.listener = listener;
  }

  removeEventListener(
    type: "message",
    listener: (event: MessageEvent<unknown>) => void,
  ): void {
    if (type === "message" && this.listener === listener) {
      this.listener = null;
    }
  }

  terminate(): void {
    this.terminated = true;
  }

  emit(data: unknown): void {
    this.listener?.({ data } as MessageEvent<unknown>);
  }
}

const payload: SnapshotBuildPayload = {
  entry: globalPowerPlantsCatalogEntry,
  id: "snapshot-1",
  fetchedAt: "2026-12-30T18:00:00Z",
  fetchedBytes: 1234,
  rows: [],
  explorationFilters: [],
};

const artifact = {
  id: "snapshot-1",
} as unknown as SnapshotArtifact;

describe("DataWorkerClient", () => {
  it("posts build request and resolves matching response", async () => {
    const worker = new FakeWorker();
    const client = new DataWorkerClient(worker);
    const promise = client.buildSnapshot(payload);
    expect(worker.messages).toEqual([
      {
        id: 1,
        kind: "build-snapshot",
        payload,
      },
    ]);
    worker.emit({ ok: true });
    worker.emit({ id: 99, ok: true, result: artifact });
    worker.emit({ id: 1, ok: true, result: artifact });
    await expect(promise).resolves.toBe(artifact);
    client.terminate();
  });

  it("rejects matching worker error response", async () => {
    const worker = new FakeWorker();
    const client = new DataWorkerClient(worker);
    const promise = client.buildSnapshot(payload);
    const assertion = expect(promise).rejects.toThrow(
      "row schema drift",
    );
    worker.emit({
      id: 1,
      ok: false,
      error: "row schema drift",
    });
    await assertion;
    client.terminate();
  });

  it("terminate rejects pending work explicitly", async () => {
    const worker = new FakeWorker();
    const client = new DataWorkerClient(worker);
    const promise = client.buildSnapshot(payload);
    const assertion = expect(promise).rejects.toThrow(
      "Data worker terminated",
    );
    client.terminate();
    await assertion;
    expect(worker.terminated).toBe(true);
    expect(worker.listener).toBeNull();
  });
});
