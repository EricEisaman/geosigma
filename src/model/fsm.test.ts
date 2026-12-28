import { describe, expect, it, vi } from "vitest";
import { Fsm } from "./fsm";

type State = "idle" | "loading" | "ready";
type Event = "start" | "done" | "reset";

function makeFsm() {
  return new Fsm<State, Event>("idle", [
    { from: "idle", event: "start", to: "loading" },
    { from: "loading", event: "done", to: "ready" },
    { from: "ready", event: "reset", to: "idle" },
  ]);
}

describe("Fsm", () => {
  it("starts idle and reports allowed events", () => {
    const fsm = makeFsm();
    expect(fsm.state).toBe("idle");
    expect(fsm.can("start")).toBe(true);
    expect(fsm.can("done")).toBe(false);
  });

  it("moves on valid events and ignores invalid ones", () => {
    const fsm = makeFsm();
    expect(fsm.send("done")).toBe(false);
    expect(fsm.state).toBe("idle");
    expect(fsm.send("start")).toBe(true);
    expect(fsm.state).toBe("loading");
  });

  it("notifies subscribers until unsubscribed", () => {
    const fsm = makeFsm();
    const listener = vi.fn();
    const off = fsm.subscribe(listener);
    fsm.send("done");
    expect(listener).not.toHaveBeenCalled();
    fsm.send("start");
    expect(listener).toHaveBeenCalledWith("loading", "start");
    off();
    fsm.send("done");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
