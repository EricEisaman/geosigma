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

function statusHtml(status: string): string {
  return (
    `<p class="status" role="alert">` +
    escapeHtml(status) +
    "</p>"
  );
}

export function renderShell(vm: ShellViewModel): string {
  const status =
    vm.status === null ? "" : statusHtml(vm.status);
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
            </div>
          </div>
          <button
            type="button"
            class="fullscreen-toggle"
            data-action="toggle-fullscreen"
            aria-label="Toggle fullscreen"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M4 9V4h5M20 9V4h-5" />
              <path d="M4 15v5h5M20 15v5h-5" />
            </svg>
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
        <section id="design" class="wrapper">
          <div class="inner">
            <h2>Design</h2>
            <p>Layer Designer and candidate issues.</p>
          </div>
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
