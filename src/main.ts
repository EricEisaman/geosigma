import { Fsm } from "./model/fsm";
import { renderShell } from "./view/shell-view";
import "./view/shell.css";

type ShellState = "booting" | "ready" | "failed";
type ShellEvent = "ready" | "failed";

const fsm = new Fsm<ShellState, ShellEvent>(
  "booting",
  [
    { from: "booting", event: "ready", to: "ready" },
    { from: "booting", event: "failed", to: "failed" },
  ],
);

const status: string | null = null;

function render(): void {
  const app = document.getElementById("app");
  if (app === null) return;
  app.innerHTML = renderShell({
    state: fsm.state,
    status,
  });
}

function wireFullscreen(): void {
  const selector = "[data-action=toggle-fullscreen]";
  const button = document.querySelector(selector);
  if (button === null) return;
  button.addEventListener("click", () => {
    if (document.fullscreenElement === null) {
      void document.documentElement
        .requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  });
}

fsm.subscribe(() => {
  render();
  wireFullscreen();
});

render();
wireFullscreen();
fsm.send("ready");
