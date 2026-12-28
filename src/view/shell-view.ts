export type ShellViewModel = {
  readonly state: string;
  readonly status: string | null;
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function statusHtml(status: string | null): string {
  const text = status === null ? "" : status;
  return (
    '<p id="globe-status"' +
    ' class="status"' +
    ' role="alert">' +
    escapeHtml(text) +
    "</p>"
  );
}
export function renderShell(vm: ShellViewModel): string {
  const status = statusHtml(vm.status);
  return `
    <section id="sidebar">
      <div class="inner">
        <p class="brand">GeoSigma</p>
        <nav aria-label="Primary">
          <ul>
            <li>
              <a href="#globe" class="active">Globe</a>
            </li>
            <li><a href="#layers">Layers</a></li>
            <li><a href="#data">Data</a></li>
            <li><a href="#design">Design</a></li>
          </ul>
        </nav>
      </div>
    </section>
    <div id="wrapper">
      <main>
        <section
          id="globe"
          class="wrapper fullscreen"
          aria-label="Globe"
          data-state="${escapeHtml(vm.state)}"
        >
          <div class="inner">
            <h1>GeoSigma</h1>
            <p class="lede">
              GeoSpatial GeoData Visualization
            </p>
            ${status}
            <div id="globe-canvas" class="globe-canvas">
              <canvas id="globe-render"></canvas>
              <p
                id="globe-attribution"
                class="globe-attribution"
              ></p>
              <button
                type="button"
                class="fullscreen-toggle"
                data-action="toggle-canvas-fullscreen"
                aria-label="Toggle globe fullscreen"
              >
                <span class="fullscreen-icon"></span>
              </button>
            </div>
          <button
            type="button"
            class="fullscreen-toggle"
            data-action="toggle-page-fullscreen"
            aria-label="Toggle page fullscreen"
          >
            <span class="fullscreen-icon"></span>
          </button>
        </section>
        <section id="layers" class="wrapper">
          <div class="inner">
            <h2>Layers</h2>
            <p>Layer catalog, style, and provenance.</p>
          </div>
        </section>
        <section id="data" class="wrapper">
          <div class="inner">
            <h2>Data</h2>
            <p>Dataset catalog and snapshot pins.</p>
          </div>
        </section>
        <section id="design" class="wrapper designer-section">
          <div id="designer-root"></div>
        </section>
      </main>
      <footer id="footer" class="wrapper">
        <div class="inner">
          <p>
            &copy; OpenStreetMap contributors, ODbL.
          </p>
        </div>
      </footer>
    </div>
  `;
}

export function updateGlobeStatus(
  status: string | null,
): void {
  const el = document.getElementById(
    "globe-status");
  if (el === null) return;
  el.textContent = status === null ? "" : status;
}

export function updateGlobeAttribution(
  attribution: string | null,
): void {
  const text =
    attribution === null ? "" : attribution;
  for (const id of [
    "globe-attribution",
    "designer-attribution",
  ]) {
    const el = document.getElementById(id);
    if (el !== null) el.textContent = text;
  }
}

export function updateShellState(
  state: string,
): void {
  const el = document.getElementById("globe");
  if (el === null) return;
  el.setAttribute("data-state", state);
}
