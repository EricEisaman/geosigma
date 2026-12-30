import type { SnapshotArtifact } from "../model/dataset";
import type {
  SnapshotBuildPayload,
  SnapshotBuildRequest,
} from "./data-worker-core";
import { isWorkerResponse } from "./worker-protocol";

export type DataWorkerLike = {
  postMessage(message: unknown): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<unknown>) => void,
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: MessageEvent<unknown>) => void,
  ): void;
  terminate(): void;
};

type PendingSnapshot = {
  readonly resolve: (artifact: SnapshotArtifact) => void;
  readonly reject: (error: Error) => void;
};

function createDataWorker(): DataWorkerLike {
  return new Worker(
    new URL("./data-worker.ts", import.meta.url),
    { type: "module" },
  ) as unknown as DataWorkerLike;
}

export class DataWorkerClient {
  private nextId = 1;
  private readonly pending = new Map<
    number,
    PendingSnapshot
  >();
  private readonly handleMessage = (
    event: MessageEvent<unknown>,
  ): void => {
    if (!isWorkerResponse(event.data)) return;
    const pending = this.pending.get(event.data.id);
    if (pending === undefined) return;
    this.pending.delete(event.data.id);
    if (event.data.ok) {
      pending.resolve(
        event.data.result as SnapshotArtifact,
      );
    } else {
      pending.reject(new Error(event.data.error));
    }
  };

  constructor(
    private readonly worker: DataWorkerLike = createDataWorker(),
  ) {
    this.worker.addEventListener(
      "message",
      this.handleMessage,
    );
  }

  buildSnapshot(
    payload: SnapshotBuildPayload,
  ): Promise<SnapshotArtifact> {
    const id = this.nextId;
    this.nextId += 1;
    const request: SnapshotBuildRequest = {
      id,
      kind: "build-snapshot",
      payload,
    };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        this.worker.postMessage(request);
      } catch (error) {
        this.pending.delete(id);
        reject(
          error instanceof Error
            ? error
            : new Error("Data worker postMessage failed"),
        );
      }
    });
  }

  terminate(): void {
    this.worker.removeEventListener(
      "message",
      this.handleMessage,
    );
    const pending = [...this.pending.values()];
    this.pending.clear();
    for (const item of pending) {
      item.reject(new Error("Data worker terminated"));
    }
    this.worker.terminate();
  }
}
