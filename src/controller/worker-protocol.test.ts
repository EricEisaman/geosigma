import { describe, expect, it } from "vitest";
import {
  isWorkerResponse,
  type TileSelectionRequest,
} from "./worker-protocol";

describe("worker protocol", () => {
  it("carries request identity for stale reply dropping", () => {
    const request: TileSelectionRequest = {
      id: 7,
      kind: "tile-selection",
      payload: { lon: 0, lat: 0, radius: 1.8 },
    };
    expect(request.id).toBe(7);
    expect(request.kind).toBe("tile-selection");
  });

  it("validates worker responses", () => {
    expect(
      isWorkerResponse({ id: 7, ok: true, result: null }),
    ).toBe(true);
    expect(
      isWorkerResponse({ id: 7, ok: false, error: "boom" }),
    ).toBe(true);
    expect(isWorkerResponse({ ok: true })).toBe(false);
    expect(isWorkerResponse(null)).toBe(false);
  });
});
