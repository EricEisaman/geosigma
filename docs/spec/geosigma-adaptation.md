# GeoSigma Adaptation Spec

Status: Draft for implementation tickets.
Source: Grilling decisions Q1 to Q61 and riders in AGENTS.md.
Branch context: feat/geosigma-adaptation. Main and live legacy Pages stay untouched until the cutover ticket.

## 1. Purpose

GeoSigma adapts geosigma into an accessible geospatial workbench for open data.
Students and teachers can inspect, combine, and explain Layers without hidden state.
Career researchers can trace provenance, license, schema, and transformation history.
Code, contracts, and Dataset metadata stay greppable in plain text where practical.

## 2. Canonical Terms

GLOSSARY.md is canonical for product language.

- Data Source: an external provider or service that publishes data.
- Dataset: a versioned, described collection obtained from a Data Source.
- Layer: a Project-owned visual and analytical unit derived from one or more Datasets.
- Project: the saved workspace containing Layers, graphs, annotations, views, and exports.

New product terms enter GLOSSARY.md before use in code or tickets.

## 3. Product Parts

One Project feeds three parts over shared Model state.

- Data Visualizer: globe, linked table and chart, place search, measurement, and snapshot export.
- Data Integrator: discover, preview, pin, update-check, and describe Datasets from Data Sources.
- Data Layer Designer: dataflow graph editor for load, transform, filter, derive, join, aggregate, cluster, style, and output nodes.

No part owns a private copy of Project data. Views render Model state and emit events.
Example Layer: user-defined ETL and formulas plus k-means clustering over a pinned Dataset.

## 4. Users and Access

- Student: loads a Dataset, builds a Layer, reads the table, and exports a report.
- Teacher: prepares a Project, checks provenance, and reviews student exports.
- Researcher: pins snapshots, audits schemas, and reproduces transformations from the graph.

Keyboard operation, visible focus, and table alternatives are required for core flows.
UI strings are externalized from the first slice, English first, with locale number and date formatting.
Language Datasets carry native name and transliteration fields without lossy conversion.

## 5. Architecture

- Toolchain: devcontainer, pnpm through Corepack, Vite, and strict TypeScript.
- Strict MVC: Model owns Project, Layer, Dataset, graph, selection, and FSM state.
- View renders DOM, canvas, charts, table, and Babylon scene from Model state.
- Controller translates gestures and UI events into Model commands.
- Views never mutate Model. Controllers never render.
- FSM covers app mode, loading, graph execution, basemap fallback, update check, and candidate flow.
- Invalid FSM transitions are rejected and covered by Vitest.
- ECS is a derived render projection for globe entities, components, and systems.
- Model remains source of truth. ECS never becomes a second Project store.
- Coordination is event-driven. No timeouts coordinate state. No fake success paths.
- Intensive or blocking work runs in a standard worker or a Rust WASM worker.
- Multiple Rust crates and workers are allowed as orthogonal compute needs arise.
- Worker contracts use typed messages with explicit result and error events.
- Development-time model artifacts are JSON or TypeScript and verified by Vitest.
- Runtime Project artifacts are schema-validated before Model admission.
- AGENTS.md riders are binding. Installed agent skills live under .agents/skills.

## 6. Rendering and Devices

- Babylon.js is the only 3D engine. Three.js does not enter the app.
- WebGPU is preferred with a clean WebGL2 fallback and identical scene semantics.
- Engine capability is an explicit Model state shown to the user when fallback occurs.
- iPad performance is a primary design target, not a port.
- Touch gestures, panel layout, hardware scaling, thin instancing, freezing, and texture budgets are tuned for iPad.
- Rendered changes require human e2e dev-server inspection, including iPad Safari and Chrome for device-facing work.
- Preserve the clean responsive Hyperspace UI pattern.
- Fullscreen uses an icon-only control and syncs state from fullscreenchange events.
- Page fullscreen and 3D viewer canvas
  fullscreen are separate icon-only
  controls with separate state, each
  synced from fullscreenchange events.
- Custom GLSL and WGSL polygon shaders are allowed in Layer Designer with declared inputs.
- Shader source saves in the Project artifact. Compile failure is an explicit error state.
- Shader failure preserves prior Layer state and never substitutes a silent fake material.

## 7. Data, Standards, and Adapters

- OGC standards govern formats, transport, and visualization where applicable.
- Preferred paths include OGC API Features, Tiles, Maps, Coverages, EDR, and Records.
- GeoJSON is the interchange shape for vector features unless a standard path fits better.
- CRS, units, missing-value meaning, license, and attribution travel with every Dataset.
- Units use UCUM codes where a unit applies.
- Data adapters are declared in JSON or TypeScript manifests, never buried in View code.
- Adapter manifest fields: id, title, provider, homepage, license, attribution, access kind, endpoint, format, schema, geometry field, time field, update cadence, snapshot policy, and terms URL.
- Datasette remote JSON API is the first integration path.
- Global power plants is the first Dataset through that path.
- Datasette queries are declared templates with explicit pagination and surfaced row limits.
- Dataset scope includes economic, finance, industrial, agricultural, language, natural-resource, and other open geospatial data.
- Pinned snapshots record source hash, fetch time, schema, extent, and feature count.
- Update check is a manual user event with schema, count, and extent diff summary.
- Refresh requires user confirmation and creates a new snapshot version.
- Projects and snapshots persist in local browser storage with explicit quota errors.
- Portable Project export and import use the same schema-validated artifact shape.

## 8. Basemap and Place Search

- Basemap primary source is OpenStreetMap through a declared adapter.
- OSM attribution and ODbL notice stay visible on the globe.
- Tile or vector source selection respects the OSM tile usage policy.
- Natural Earth is the offline fallback basemap artifact, precached with the app shell.
- Basemap failure switches to Natural Earth with an explicit state, never a blank globe.
- Place search uses an OpenStreetMap Nominatim adapter under its usage policy.
- Search submits explicitly. Autocomplete request hammering is prohibited.
- Search results fly the camera and drop a temporary marker with attribution visible.
- Offline search uses Natural Earth country and place names from the precached artifact.
- A search marker becomes persistent only when the user saves it as annotation.

## 9. Layer Designer Graph

- Layer Designer is a web-native dataflow graph editor in the SpatialNode reference pattern.
- No Qt or Python dependency enters the web app.
- Model owns the graph of typed nodes and connections. View renders the node canvas. Controller handles gestures.
- Node types: load, transform, filter, derive, join, aggregate, cluster, style, and output.
- Port types include Dataset, Geometry, Table, Coverage, Style, and Scalar.
- Connection validation and cycle rejection happen before Model admission.
- Execution uses event-driven dirty propagation downstream from changed nodes.
- Graph execution FSM states include idle, running, error, and complete.
- Worker and Rust WASM nodes report through typed result and error events.
- Selected node parameters edit in an inspector form generated from node schema.
- Derive nodes support user-defined ETL formulas with located validation errors.
- Formula errors name node, port, and field. Invalid formulas never run silently.
- K-means cluster node exposes seed and parameters for deterministic results.
- Cluster output includes cluster id per feature plus summary statistics.
- Graph serializes as a versioned JSON artifact with Vitest round-trip verification.

## 10. Linked Views, Annotation, and Measurement

- Selection syncs across globe, data table, and chart from one Model selection state.
- Chart types are bar, line, scatter, and histogram over Layer fields.
- Charts render as vanilla SVG. The table remains the accessible alternative.
- Charts are Views over Model state, never separate data copies.
- Annotation Layers hold points, lines, and polygons inside the Project.
- Annotations are ordinary Layers: toggleable, styleable, and exportable as GeoJSON.
- Measurement reports geodesic distance and area with UCUM units.
- Measurement includes potential satellite-based metrics.
- Annotation or Layer geometry samples satellite coverages through OGC API Coverages or EDR adapters.
- Satellite sampling produces zonal statistics as a graph node output.
- Satellite output declares source, acquisition time, resolution, license, and provenance.
- Candidate satellite sources include Copernicus Sentinel, Landsat, and NASA Earthdata collections discovered through STAC catalogs.
- Measurement display shows resolution and uncertainty context. False precision is prohibited.

## 11. Persistence, Export, and Report

- Projects, snapshots, graphs, annotations, and view state persist in local browser storage.
- Stored artifacts carry schema version. Migrations are Vitest-verified before release.
- Import validates schema and license notices before Model admission.
- Import conflicts are explicit. Silent overwrite is prohibited.
- Layer export includes GeoJSON plus metadata, license, attribution, and provenance.
- Globe snapshot exports PNG with basemap and Layer attribution rendered into the image.
- Project report exports Markdown and HTML for classroom submission and researcher appendix.
- Report includes Layer metadata, licenses, provenance, charts, measurement context, and candidate issue links.

## 12. OpenSigmaData Candidate Flow

- OpenSigmaData is a separate repository with a separate agent workflow.
- Contribution begins in Layer Designer with a candidate issue opened through the GitHub API under the user identity.
- Candidate opening requires Layer validation and duplicate search to pass first.
- GeoSigma never opens candidate issues anonymously or as a bot.
- GeoSigma never stores GitHub tokens persistently and never uploads Dataset rows in a candidate issue.
- Maintainer acceptance on the issue gates any pull request invitation.
- The publish package remains local until acceptance.
- Candidate authorization uses a GitHub App with Issues read and write plus Metadata read only.
- Layer Designer runs the web authorization flow with PKCE.
- A tiny stateless exchange proxy holds the client secret and deploys separately from Pages.
- Proxy accepts only allowlisted origins, exchanges code and refresh tokens only, stores nothing, and logs no tokens.
- Access tokens live in memory only and expire.
- If the proxy is down, fallback is a prefilled issue form with the same generated body, submitted manually by the user.
- Accepted contributors receive an own directory under established categories per the future interchange specification.

## 13. PWA, Branding, README, and Pages

- Fullscreen and PWA support follow Microsoft Edge best practices.
- PWA shell, icons, manifest, service worker, and Natural Earth fallback precache as one versioned unit.
- Service worker update is an explicit user event, never a silent mid-session swap.
- Brand is GeoSigma. Identifiers use lowercase geosigma.
- Logo, icons, and banner direction: globe with capital Greek Σ.
- README uses a GitHub-optimized hero banner, badges, and shields reporting real state only.
- README badges never claim passing, deployed, or supported states without a live source.
- GitHub Pages deployment moves to workflow control in the cutover ticket only.
- Legacy main and live Pages remain untouched until cutover verification passes.

## 14. Quality Gates

- Vitest covers Model logic, FSM transitions, adapter manifests, artifact round-trips, and graph execution.
- Lint enforces MVC import boundaries and bans timeout-based coordination where practical.
- Strict TypeScript governs Model contracts, worker messages, and adapter manifests.
- Rendered changes require human e2e dev-server inspection before commit.
- Device-facing rendered changes require iPad inspection before commit.
- Accessibility checks cover keyboard flow, visible focus, contrast, and table alternatives.
- iPad performance budgets cover frame time, texture memory, worker time, and bundle size.
- Numeric performance budgets freeze after the shell and globe baseline ticket measures real devices.
- Security checks cover token handling, proxy origin allowlist, and candidate issue payload limits.
- No gate passes on fake data, silent fallback, or unverified badge state.

## 15. Tracer Ticket Order

1. Foundation and gates: devcontainer, pnpm, Vite, TypeScript, MVC skeleton, Vitest, and lint.
2. Shell and globe parity: Hyperspace shell, Babylon globe, WebGPU and WebGL2 paths, basemap fallback, fullscreen.
3. Datasette tracer: adapter manifest, global power plants Dataset, preview, and snapshot pin.
4. Data Integrator: catalog, schema, license, provenance, and manual update check.
5. Layer Designer tracer: graph load, filter, derive, style, output, inspector, and k-means example.
6. Linked views and measurement: table, chart, selection sync, annotation, geodesic measurement.
7. Persistence and export: local storage, Project artifact, GeoJSON, snapshot PNG, Markdown and HTML report.
8. Candidate flow: validation, duplicate search, authorization, exchange proxy, and prefilled-form fallback.
9. Satellite measurement: STAC discovery, coverage sampling node, and zonal statistics output.
10. PWA, branding, README, and Pages cutover with deployment verification.

## 16. Open Questions

- Exact OSM tile or vector provider, terms, and attribution placement.
- Exact Datasette endpoint and schema for the global power plants Dataset.
- Adapter manifest schema version 1 freeze after the Datasette tracer.
- Numeric iPad performance budgets after baseline device measurement.
- Legacy parity checklist from the index.html audit before shell replacement.
- OpenSigmaData categories and interchange specification.
- First satellite collection, coverage adapter, and zonal statistics method.
- Exchange proxy hosting target and origin allowlist values.

## 17. Non-Goals

- No hosted Project backend in the first adaptation.
- No anonymous or bot candidate submission.
- No Three.js, Qt, or Python runtime in the web app.
- No silent Dataset refresh under an existing Layer.
- No timeout-based state coordination.
- No badge, shield, or README claim without a live source.
