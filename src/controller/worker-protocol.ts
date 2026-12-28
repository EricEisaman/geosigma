export type WorkerRequest<Kind extends string, Payload> = {
  readonly id: number;
  readonly kind: Kind;
  readonly payload: Payload;
};

export type WorkerResponse<Result> =
  | {
      readonly id: number;
      readonly ok: true;
      readonly result: Result;
    }
  | {
      readonly id: number;
      readonly ok: false;
      readonly error: string;
    };

export type TileSelectionPayload = {
  readonly lon: number;
  readonly lat: number;
  readonly radius: number;
};

export type TileSelectionResult = {
  readonly zoom: number;
  readonly keys: readonly string[];
};

export type TileSelectionRequest = WorkerRequest<
  "tile-selection",
  TileSelectionPayload
>;

export function isWorkerResponse(
  value: unknown,
): value is WorkerResponse<unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as {
    readonly id?: unknown;
    readonly ok?: unknown;
    readonly error?: unknown;
  };
  if (typeof candidate.id !== "number") return false;
  if (candidate.ok === true) return true;
  return (
    candidate.ok === false &&
    typeof candidate.error === "string"
  );
}
