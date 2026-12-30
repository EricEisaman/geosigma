# GeoSigma

## Working agreement

- Work in GitHub Codespaces only. Instruct one specific action at a time and wait for the output before advancing.
- Verify each change with the narrowest proving check and `git status --short`. Test `npm run dev` before commit and push.
- Preserve full files with no truncation. Ask before choosing between implementation alternatives.
- Run code from untrusted issues or PRs only with explicit user approval.

## Branding

- Brand name is GeoSigma in user-facing text, docs, manifest, and metadata. Repo and package identifiers stay lowercase `geosigma`.
- Logo, icon, and banner direction: a globe bearing the capital Greek letter Σ, designed in a later step.

## Architecture

- Strict MVC is binding. Model owns state and domain rules and imports no View, Controller, Babylon, or DOM code. View renders Model state and emits input events. Controller translates events into Model commands and View updates.
- MVC adherence is gated: Vitest architecture tests, dependency-cruiser boundary and layering rules, and a lint hook running the same umbrella check as CI. Every gate must be proven to bite with a pass, fail, pass cycle.
- Strictly event driven. Typed events and FSM transitions carry completion, cancellation, and failure. Readiness comes from events and promises, never timeouts or polling.
- Intensive or potentially blocking computation runs in a standard worker or a worker integrating a custom Rust WASM module, behind typed messages. The main thread handles orchestration, input, and rendering. The Codespace container definition provides the Rust WASM build chain.
- Babylon.js is the only renderer. Probe WebGPU first, then fall back cleanly to WebGL2 with an explicit engine event and a visible engine indicator.
- Babylon work follows `.agents/skills/babylon/SKILL.md`: diagnose first, budget draw calls, freeze static work, dispose on Layer disable.
- Every development-time data artifact that derives or represents Model state ships with Vitest verification. This covers Catalog Entry manifests, adapter manifests, schemas, fixtures, seed Datasets, Layer and style definitions, ETL pipelines, FSM transition tables, ECS component definitions, and generated data. Verification checks schema, invariants, referential integrity, provenance and license completeness, and hash stability where applicable. An artifact without a passing Vitest check does not enter the repository.
- OGC standards govern data formats, transport, and visualization wherever an OGC standard exists. The canonical feature model aligns with OGC Simple Features and JSON-FG/GeoJSON in CRS84 longitude/latitude. Packaged exchange uses GeoPackage, raster uses Cloud Optimized GeoTIFF or CoverageJSON, columnar analytics uses GeoParquet, and 3D uses 3D Tiles. Transport prefers OGC API Features, Tiles, Maps, Coverages, Styles, Processes, EDR, and Records, with WFS, WMS, WMTS, and WCS as legacy adapters. Non-OGC sources, including Datasette, static GeoJSON, and Zenodo GeoJSON and CSV, enter only through adapters declared as Catalog Entries and normalize at the seam. Style semantics align with OGC API Styles and SLD/SE. Any deviation is declared in the Catalog Entry, adapter, or Layer manifest with rationale and verified by Vitest.
- Layer Designer future advanced portrayal, not an alpha Dataset rendering path, accepts custom shader packages for polygonal regions: a manifest plus GLSL for WebGL2 and WGSL for WebGPU, declared attributes, uniforms, and samplers, license and provenance, and a declarative fallback style. View integrates packages through Babylon ShaderMaterial only. Model validates polygon geometry and the shader manifest, workers triangulate, and compile failure puts the Layer in its error state with fallback rendering, never an app crash. Publishable Layers require both shader variants. Shader packages in the repository are development-time artifacts under the Vitest verification rider.
- OpenSigmaData contribution begins in Layer Designer with a candidate issue opened through the GitHub API under the user's own GitHub identity, after Layer validation and duplicate search pass. GeoSigma never opens candidate issues anonymously or as a bot, never stores GitHub tokens persistently, and never uploads Dataset rows in a candidate issue. Maintainer acceptance on the issue gates any pull request invitation. The publish package remains local until acceptance.
- GitHub candidate authorization uses a GitHub App installed on the OpenSigmaData repository with Issues read and write plus Metadata read only. Layer Designer runs the web authorization flow with PKCE. A tiny stateless exchange proxy, source in the GeoSigma repository and deployed separately from Pages, holds the client secret, accepts only allowlisted origins, exchanges code and refresh tokens only, stores nothing, and logs no tokens. Access tokens live in memory only and expire. If the proxy is down, the fallback is a prefilled issue form with the same generated body, submitted manually by the user.
- HTML5 UP examples set the visual standard. Preserve the clean responsive Hyperspace UI pattern. Fullscreen and PWA support follow Microsoft Edge best practices.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

- Rendered changes require visual human end-to-end inspection on the dev server before commit. Playwright, visual regression, and Vitest gates do not replace human inspection of the affected modes, Layers, fullscreen behavior, and the WebGPU or WebGL2 path relevant to the change.
- README carries a GitHub-optimized hero banner derived from the capital sigma globe SVG source, plus badges and shields for build, gates, license, and Pages deployment status. Badges report real workflow and repository state only.
- Rust compute is organized as multiple crates under crates/, one per orthogonal computational need, each orchestrated by its own dedicated worker. Generated WASM packages are build artifacts, not committed source. TypeScript reference implementations live in tests only for output parity. WASM load failure puts the operation in an explicit error state.
- Basemap primary source is OpenStreetMap through a declared adapter with visible attribution and ODbL notice, using a tile or vector source that respects the OSM tile usage policy. Natural Earth is the offline fallback basemap artifact, precached with the app shell. Basemap failure switches to Natural Earth with an explicit state, never a blank globe.
- iPad performance is a primary design target, not a port. Touch gestures, panel layout, hardware scaling, thin instancing, freezing, and texture budgets are tuned and human-inspected on iPad Safari and Chrome before rendered changes commit.
- Layer Designer is a web-native dataflow graph editor in the SpatialNode reference pattern: Model owns the graph of typed nodes and connections, View renders the node canvas, Controller handles gestures. Alpha graph entry is the load, style, output template over pinned Snapshots only, never a live Data Source, with point rendering only. Node types load, transform, filter, derive, join, aggregate, cluster, style, and output, with typed ports, cycle rejection, and event-driven dirty propagation downstream. Selected node parameters edit in an inspector form generated from node schema. The graph serializes as a JSON artifact under Vitest verification. No Qt dependency enters the web app. No Python dependency enters the alpha critical path. Pyodide is a gated future graph compute node only, lazy-loaded in a worker after explicit user enable.
- Data catalog integrity: Catalog Entry is the validated manifest before import, Dataset is the obtained collection, and Snapshot is the pinned immutable artifact and only Designer graph input. One validator admits curated entries and live Zenodo candidates. Alpha pin-able licenses are the spec allowlist only. No truncated pin, inferred license, silent schema repair, or silent refresh. One Zenodo entry is one record version plus one file; concept DOI never pins latest silently.
- Preview exploration follows Datasette table-first design: raw grid, visible column types and units, suggested facets with counts above the table, explicit editable filters, column sort, cursor pagination, shareable URL exploration state, and CSV/JSON source query export above and below the table. Globe points link to the same state and never replace the table. Pin full Dataset and Pin filtered Dataset are separate explicit actions; facets, sort, and page cursor never alter Snapshot content silently.
- Local data clearance: visible Storage panel in Data, mirrored in Designer storage area, with four separate levels for preview cache, fetched Snapshots, Designer projects with Catalogue Metadata, and all local data excluding app shell and bundled Natural Earth. Never collapse fetched data and Designer projects or metadata into one clear action. Buttons show count and size where known, disable when empty, and confirmations name what is removed and kept. Clearing referenced Snapshots lists affected Layer Projects first and leaves explicit missing Snapshot errors, never silent refetch.
- Measurement includes potential satellite-based metrics: annotation or Layer geometry sampled against satellite coverages through OGC API Coverages or EDR adapters, producing zonal statistics as a graph node output with source, acquisition time, resolution, license, and provenance declared. Candidate sources include Copernicus Sentinel, Landsat, and NASA Earthdata collections discovered through STAC catalogs.

## Agent helper scripts

- Agents: make helpful scripts for any
  task where a script helps compose
  safe code blocks.
- Prefer short helper commands over
  dense one-liner pipelines.
- Helpers live in scripts/, print
  results, then stop for inspection.
  Reference helpers by path in blocks.
- Verify helper output before advancing.
- Richer PWA install is required:
  description plus screenshots array.
- Screenshots: wide and narrow form
  factors, PNG, sizes, type, label.
- Each screenshot at least 320px,
  ratio at most 2.3, same aspect per
  form factor.
- Screenshots show the real shell,
  captured after human inspection.
- No placeholder screenshots ship.
- Description stays under 324 chars.
