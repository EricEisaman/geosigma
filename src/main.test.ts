import { describe, expect, it } from "vitest";
import mainSource from "./main.ts?raw";

describe("composition root", () => {
  it("renders the shell into app", () => {
    expect(mainSource).toContain("renderShell");
    expect(mainSource).toContain("app");
  });
  it("imports the shell stylesheet", () => {
    expect(mainSource).toContain("shell.css");
  });

  it("drives shell state from the FSM", () => {
    expect(mainSource).toContain("new Fsm");
    expect(mainSource).toContain("subscribe");
  });
  it("wires the fullscreen control", () => {
    expect(mainSource).toContain("fullscreen");
    expect(mainSource).toContain("click");
    expect(mainSource).toContain(
      "toggle-data-fullscreen",
    );
    expect(mainSource).toContain("data-root");
  });
});
