import { describe, expect, it } from "vitest";
import {
  createSurfaceFsm,
  initialSurfaceState,
  surfaceOf,
} from "./surface-state";

describe("surface FSM", () => {
  it("starts from hash", () => {
    expect(initialSurfaceState("#design")).toBe("designer");
    expect(initialSurfaceState("")).toBe("globe");
    expect(createSurfaceFsm("#design").state).toBe("designer");
  });

  it("switches surface on pointer and hash in page", () => {
    const fsm = createSurfaceFsm("");
    expect(fsm.send("pointer-designer")).toBe(true);
    expect(fsm.state).toBe("designer");
    expect(fsm.send("hash-globe")).toBe(true);
    expect(fsm.state).toBe("globe");
  });

  it("preserves page fullscreen across surface switch", () => {
    const fsm = createSurfaceFsm("");
    fsm.send("enter-page-fullscreen");
    expect(fsm.state).toBe("page-fullscreen-globe");
    fsm.send("pointer-designer");
    expect(fsm.state).toBe("page-fullscreen-designer");
    fsm.send("exit-fullscreen-designer");
    expect(fsm.state).toBe("designer");
  });

  it("locks globe fullscreen against pointer and hash", () => {
    const fsm = createSurfaceFsm("");
    fsm.send("enter-globe-fullscreen");
    expect(fsm.send("pointer-designer")).toBe(false);
    expect(fsm.send("hash-designer")).toBe(false);
    expect(fsm.state).toBe("globe-fullscreen");
    fsm.send("exit-fullscreen-designer");
    expect(fsm.state).toBe("designer");
  });

  it("locks designer fullscreen against pointer and hash", () => {
    const fsm = createSurfaceFsm("#design");
    fsm.send("enter-designer-fullscreen");
    expect(fsm.send("pointer-globe")).toBe(false);
    expect(fsm.send("hash-globe")).toBe(false);
    expect(fsm.state).toBe("designer-fullscreen");
    fsm.send("exit-fullscreen-globe");
    expect(fsm.state).toBe("globe");
  });

  it("enters either fullscreen from either page surface", () => {
    const globe = createSurfaceFsm("");
    globe.send("enter-designer-fullscreen");
    expect(globe.state).toBe("designer-fullscreen");
    const designer = createSurfaceFsm("#design");
    designer.send("enter-globe-fullscreen");
    expect(designer.state).toBe("globe-fullscreen");
  });

  it("rejects exit in page and page entry while locked", () => {
    const fsm = createSurfaceFsm("");
    expect(fsm.send("exit-fullscreen-globe")).toBe(false);
    fsm.send("enter-globe-fullscreen");
    expect(fsm.send("enter-page-fullscreen")).toBe(false);
    expect(fsm.state).toBe("globe-fullscreen");
  });

  it("locks data fullscreen and preserves surface", () => {
    const globe = createSurfaceFsm("");
    globe.send("enter-data-fullscreen");
    expect(globe.state).toBe("data-fullscreen-globe");
    expect(globe.send("pointer-designer")).toBe(false);
    expect(globe.send("hash-designer")).toBe(false);
    globe.send("exit-fullscreen-globe");
    expect(globe.state).toBe("globe");

    const designer = createSurfaceFsm("#design");
    designer.send("enter-page-fullscreen");
    designer.send("enter-data-fullscreen");
    expect(designer.state).toBe(
      "data-fullscreen-designer",
    );
    designer.send("exit-fullscreen-designer");
    expect(designer.state).toBe("designer");
  });

  it("maps every state to its surface", () => {
    expect(surfaceOf("globe")).toBe("globe");
    expect(surfaceOf("globe-fullscreen")).toBe("globe");
    expect(surfaceOf("page-fullscreen-globe")).toBe("globe");
    expect(surfaceOf("designer")).toBe("designer");
    expect(surfaceOf("designer-fullscreen")).toBe("designer");
    expect(surfaceOf("data-fullscreen-globe")).toBe("globe");
    expect(surfaceOf("data-fullscreen-designer")).toBe(
      "designer",
    );
    expect(surfaceOf("page-fullscreen-designer")).toBe("designer");
  });
});
