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
- Catalog Entry: a validated manifest describing one obtainable Dataset query, file, or record version. It carries no data rows and is not Catalogue Metadata.
- Dataset: a versioned, described collection obtained from a Data Source through a Catalog Entry.
- Snapshot: an immutable local artifact created by pinning a Dataset. Only a Snapshot enters a Layer Designer graph load node.
- Pin: the explicit user action that fetches a Catalog Entry into a Snapshot.
- Layer: a Project-owned visual and analytical unit, derived from Datasets, rules, geometry, style, or plugin payload.
- Project: the saved workspace containing Layers, graphs, annotations, views, and exports.
- Layer Project: a Designer project document containing metadata, project `baseMap`, and ordered Design Layers.
- Design Layer: a generalized layer envelope with `id`, `name`, `kind`, `visible`, `opacity`, and `payload`.
- BaseMap: project level basemap object under design layers. It is not a Design Layer.
- Draft: an unsaved Model branch edited by structural sharing while the active project remains untouched.
- Preview Mode: Model state where the embedded globe renders basemap plus the current Design Layer only.
- Catalogue Metadata: lightweight local project metadata loaded at startup without loading inactive project payloads. Project catalogue only.

New product terms enter GLOSSARY.md before use in code or tickets.

## 3. Product Parts

One Model feeds the product parts. All state lives in Model, and Controller is the only manipulator.

- Data Visualizer: globe, linked table and chart, place search, measurement, and globe image export.
- Data Integrator: browse Catalog Entries, search Zenodo, preview, pin Snapshots, update-check, and describe Datasets from Data Sources.
- Data Layer Designer: own fullscreen application embedding the globe viewer. First slice edits label Design Layers in a Layer Project with preview, draft, undo, IndexedDB storage, export, and import. Alpha adds a graph Design Layer mode whose load node accepts pinned Snapshots only, with a load, style, output template for simple Dataset rendering.

No part owns a private copy of Project data. Views render Model state and emit intents. Embedded globe viewer is passive.
Example Layer: user-defined ETL and formulas plus k-means clustering over a pinned Snapshot.

## 4. Users and Access

- Student: loads a Dataset, builds a Layer, reads the table, and exports a report.
- Teacher: prepares a Project, checks provenance, and reviews student exports.
- Researcher: pins Snapshots, audits schemas, and reproduces transformations from the graph.

Keyboard operation, visible focus, and table alternatives are required for core flows.
UI strings are externalized from the first slice, English first, with locale number and date formatting.
Language Datasets carry native name and transliteration fields without lossy conversion.

## 5. Architecture

- Toolchain: devcontainer, pnpm through Corepack, Vite, and strict TypeScript.
- Strict MVC: all state lives solely in the Model, including Project, Layer, Dataset, graph, selection, preview mode, draft, history, camera, storage status, runtime basemap status, warnings, errors, and FSM state.
- View renders DOM, canvas, charts, table, and Babylon scene from Model state. View is stateless and emits intents only.
- Controller is stateless and is the only manipulator of data: intent plus Model in, new Model plus effects out.
- Views never mutate Model. Controllers never render.
<!-- designer-architecture -->
- Controller state does not exist. View state does not exist. Embedded globe viewer state does not exist.
- Storage, workers, file export, file import, and globe viewer rendering are Controller effects.
- Camera movement is an intent to Controller. Controller writes camera into Model. Viewer applies Model.
- Model is immutable. Controller edits by structural sharing: only the changed path is copied, everything else is reused by reference.
- Designer is its own fullscreen enabled application embedding the same globe viewer used by the Globe application.
- Embedded globe viewer is a passive rendering adapter and owns no application state.
- FSM covers app mode, loading, catalog search, Dataset preview, pin, data worker parse and hash, graph execution, basemap fallback, update check, and candidate flow.
- Invalid FSM transitions are rejected and covered by Vitest.
- ECS is a derived render projection for globe entities, components, and systems.
- Model remains source of truth. ECS never becomes a second Project store.
- Coordination is event-driven. No timeouts coordinate state. No fake success paths.
- Intensive or blocking work runs in a standard worker or a Rust WASM worker.
- Multiple Rust crates and workers are allowed as orthogonal compute needs arise.
- Worker contracts use typed messages with explicit result and error events.
- Data file parse, validation, canonicalization, and Snapshot hashing run in a dedicated data worker.
- Curated Catalog Entry manifests are Model-owned TypeScript modules. One runtime validator admits curated entries and live Zenodo candidates.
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
- Page fullscreen, Designer fullscreen, and 3D viewer canvas fullscreen are separate icon-only controls.
- Fullscreen facts are Model state synced from fullscreenchange events through Controller.
- Globe and Designer surface handoff is a Model FSM with globe, designer, globe-fullscreen, designer-fullscreen, page-fullscreen-globe, and page-fullscreen-designer states. Pointer and hash events move only page and page-fullscreen states. Globe fullscreen and Designer fullscreen lock the surface. fullscreenchange is the authoritative enter and exit trigger, and exit destination comes from the hash.
- Babylon abstractEngine.views side effect registers after Engine and WebGPUEngine imports. Earlier registration lets dom and states overwrite getInputElement to return the working canvas, which kills drag and zoom on both view canvases.
- Custom GLSL and WGSL polygon shaders are allowed in Layer Designer with declared inputs.
- Shader source saves in the Project artifact. Compile failure is an explicit error state.
- Shader failure preserves prior Layer state and never substitutes a silent fake material.
<!-- designer-rendering -->
- Preview picking emits `labelId` intent only. Viewer never edits rules or owns selection state.
- Preview render state is resolved by Controller from Model: basemap plus current Design Layer only.

## 7. Data, Standards, and Adapters

- OGC standards govern formats, transport, and visualization where applicable.
- Preferred paths include OGC API Features, Tiles, Maps, Coverages, EDR, and Records.
- GeoJSON is the interchange shape for vector features unless a standard path fits better.
- CRS, units, missing-value meaning, license, and attribution travel with every Dataset.
- Units use UCUM codes where a unit applies.
- Catalog taxonomy has four independent axes: category, access kind, format, and geometry kind.
- Category is subject category. Alpha scope includes economic, finance, industrial, agricultural, language, natural-resource, and other open geospatial data.
- Alpha implements three access paths: `datasette-api`, `static-url`, and `repository-api` for Zenodo. The catalog ships no unavailable placeholder entries.
- Alpha formats are Datasette JSON rows normalized to Dataset table shape, GeoJSON, and CSV.
- Geometry kind taxonomy is point, line, polygon, raster, grid, and none. Alpha Dataset rendering is point only.
- Data adapters are declared as Catalog Entry manifests, never buried in View code.
- Catalog Entry identity is a stable `catalogEntryId` in provider and dataset slug form. Manifest `schemaVersion` is 1. Manifest revision is separate from Snapshot content hash.
- Catalog Entry manifest fields: `catalogEntryId`, title, category, access kind, format, geometry kind, provider, homepage, license, attribution, terms URL, endpoint or asset path or repository record and file, declared schema fields with type and unit where applicable, geometry field, time field, query template where applicable, update cadence, and snapshot policy.
- Manifest validation before catalog admission rejects unknown axis values, missing license or attribution, duplicate schema fields, and declared geometry or time fields absent from schema. No inferred license. No silent schema repair.
- Alpha pin-able license families are CC0, PDDL, public domain with explicit source statement, CC-BY, CC-BY-SA, ODbL, MIT, and Apache-2.0, with exact SPDX identifier recorded where one exists. NonCommercial, NoDerivatives, custom, and unknown licenses are not pin-able in alpha.
- Attribution is generated from title, creators or provider, version DOI or homepage, and license. It appears in Data preview, Designer layer inspector, and export provenance. Share-alike entries carry an explicit share-alike flag.
- Preview shows metadata, schema, license and attribution, file size or query count, extent, a page of 100 rows, and a deterministic stride sample of at most 10,000 points. Preview creates no Snapshot and no Designer input.
- Preview exploration follows Datasette table-first design: raw rows stay in a straightforward grid with column name, type, and unit visible; metadata, license, attribution, total row count, filtered row count, extent, and query state stay above the table; globe points are a linked view, never a replacement for the table.
- Suggested facets and facet-by-column controls sit above the table for categorical fields. Each facet lists values with counts. Selecting a facet value applies an explicit filter and recomputes table rows, other facet counts, extent, and sampled points from the same exploration state.
- Filters are visible editable controls above facets and table, each naming column, operator, and value with a remove control. No hidden filter state. Alpha operators are exact, contains, greater than, greater than or equal, less than, less than or equal, is null, and is not null where the source adapter supports them.
- Column sorting and cursor pagination are explicit exploration state. Preview page size is 100 rows. Exploration state is shareable in the URL with Catalog Entry, filters, facet fields, sort, and page cursor; opening a shared link restores preview exploration and never pins by itself.
- Current exploration query export links for CSV and JSON appear above and below the table where the source supports them, labeled as source query export and distinct from Pin.
- Pin scope is explicit. Pin full Dataset ignores exploration filters. Pin filtered Dataset appears only when filters are active, fetches all filtered rows without page or sort state, and records the filter query in Snapshot provenance. Facets, sort, and page cursor never change Snapshot content silently.
- Pin caps are 20 MB fetched payload and 100,000 Snapshot rows. Exceeding a cap is explicit unsupported with a refine path. No truncated pin.
- Snapshot records schema, rows, geometry, provenance, fetch time, extent, and feature count. Source checksum is recorded separately where the source provides one.
- Snapshot `contentHash` is SHA-256 hex over canonical JSON of schema, rows in source order, and geometry, with sorted object keys and excluding local ids and timestamps.
- Update check is a manual user event with schema, count, extent, source version, and checksum diff summary where applicable.
- Refresh requires user confirmation and creates a new Snapshot. The old Snapshot remains. No silent Dataset refresh under an existing Layer.
- Datasette remote JSON API is the first integration path. Global power plants is the first Dataset through that path.
- Datasette queries are declared templates with explicit pagination, count, and surfaced row limits. Exact endpoint and schema are verified and recorded before the entry ships.
- Static GeoJSON alpha entry is a verified `static-url` GeoJSON Catalog Entry with point geometry and a time field, candidate 【entity-USGS¦canonical_name=USGS】 earthquakes, shipped only after endpoint, CORS, license, attribution, and schema are recorded from the real source.
- Bundled Natural Earth remains BaseMap and label source in alpha, not a catalog Dataset. Local-file import is a later access kind, not an alpha Catalog Entry.
- Zenodo integration is a hard alpha requirement: curated Zenodo Catalog Entries plus constrained live Zenodo search in Data Integrator.
- Zenodo live search is constrained to open-access dataset records and supported file formats, with explicit pagination at the anonymous page size and a rate-limit error state from response headers. No retry loop coordinates state.
- Zenodo search results become candidate Catalog Entries only after passing the same manifest validation as curated entries. Unsupported results are filtered out or shown with an explicit unsupported reason, never fake preview.
- One Zenodo Catalog Entry is one record version plus one selected file. Pin records version DOI, record id, file key, checksum, and concept DOI. Concept DOI is used only for discovery and update check, never pinned as latest silently.
- Zenodo alpha files are GeoJSON and CSV only. Curated entries declare schema, geometry field, and time field. Live-search entries inspect CSV header or GeoJSON properties for preview, then the user confirms geometry, latitude and longitude, and time fields before pin. No silent schema inference admission.
- Zenodo zip, shapefile, NetCDF, GeoTIFF, and Parquet files are later adapters or Pyodide prototype gate material, not alpha pin paths.
- Only open-access Zenodo records with a present, allowlisted license are pin-able. Restricted, closed, embargoed, and unknown-license records are not pin-able. Zenodo metadata CC0 never implies file license.
- Zenodo update check resolves the concept record to the latest version and diffs version DOI, file checksum, size, and schema.
- Zenodo access is keyless public access with no token in the client. API CORS and file download CORS are probed separately from the deployed origin before Zenodo search or entries ship.
- Designer Layer Projects persist in IndexedDB with explicit quota and eviction status. Snapshots persist with explicit quota errors.
- Portable Layer Project export and import use the single JSON schema-validated artifact shape defined in Persistence.

## 8. Basemap and Place Search

- Basemap primary source is OpenStreetMap through a declared adapter.
- OSM attribution and ODbL notice stay visible on the globe.
- Tile or vector source selection respects the OSM tile usage policy.
- Natural Earth is the offline fallback basemap artifact, precached with the app shell.
- Basemap failure switches to Natural Earth with an explicit state, never a blank globe.
<!-- designer-basemap -->
- Basemap is not a designed layer, not in the design layer stack, not reorderable, and not edited like a design layer.
- Project `baseMap` is an object property of the design project as a whole.
- Schema `baseMap.kind` allows `osm` and `natural-earth` from the start. Designer UI offers OSM first.
- Runtime fallback never changes saved `baseMap.kind`. Project basemap intent and runtime basemap status are separate Model facts.
- Basemap credentials never enter the project file.
- Deployment injects `VITE_CARTO_BASEMAP_KEY` from a GitHub Actions secret during the Pages build. Local development uses ignored `.env.local`. The built key is browser visible, so it must be origin restricted where the provider supports it and rotated if abused.
- Unknown OSM style inside a known schema is preserved, warned in Model, runtime falls back, and export round trips it.
- First Designer slice basemap is CARTO-hosted OSM raster tiles with dynamic LOD and Natural Earth fallback. Self-hosted tiles are required before production.
- Binding architecture is [ADR 0001](../adr/0001-basemap-architecture.md).
- Planet PMTiles is a sovereignty path, not the first Designer slice artifact.
- First extract uses Protomaps schema to z8.
- Martin serves tiles; Planetiler is sovereignty path.
- Protomaps dark style JSON is the style contract.
- Babylon renders geometry; MapLibre does not render.
- CPU triangulation is cached in tile coordinates.
- Vertex shader drapes geometry onto sphere.
- Rust WASM worker decodes and triangulates MVT.
- NE 50m TopoJSON renders through same path.
- LOD starts single zoom behind mixed interface.
- Mixed zoom target is screen-space error.
- Per-tile failure degrades before global fallback.
- Retry is a user event, never a timer.
- SDF glyph pages load by range on demand.
- Latin, Cyrillic, and Greek pages bundle offline.
- Attribution persists state-aware on canvas.
- Pin file records PMTiles build and SHA256.
- Mirror fetch verifies pinned SHA256.
- Natural Earth fallback remains available when OSM is unavailable.
- Place search uses an OpenStreetMap Nominatim adapter under its usage policy.
- Search submits explicitly. Autocomplete request hammering is prohibited.
- Search results fly the camera and drop a temporary marker with attribution visible.
- Offline search uses Natural Earth country and place names from the precached artifact.
- A search marker becomes persistent only when the user saves it as annotation.

## 9. Layer Designer

<!-- designer-project -->
- Generalized design layer schema is defined in the first slice. Dataset catalog layers are the first layer UI. Basemap labels are built into the OSM style and always shown; there is no separate label layer or label rules.
- A layer project is metadata, project `baseMap`, and ordered design layers.
- Activating a new or locally stored layer project is a Controller transaction that places its data into the Model.
- Model holds active project in full, plus draft branch and lightweight catalogue metadata. Inactive payloads stay out of Model until activation.
- Startup loads catalogue metadata only. Activation loads one project payload.
- Activation while a draft exists blocks and prompts for save or discard. Silent draft loss is prohibited.
- New project starts with zero design layers and no selection.
- Deleting the selected layer, including the last layer, is allowed. Selection becomes null and preview exits.
- Layer envelope fields are `id`, `name`, `kind`, `visible`, `opacity`, and `payload`. Array position is stack order.
- `visible` and `opacity` are saved design intent. Selection, preview mode, draft, history, and camera are runtime Model only.
- Legacy label layers are dropped during validation, import, and share restore. `*-nolabels` basemap styles normalize to the labeled style.
- Preview mode is Model state set only by Controller intent.
- Preview mirrors the current design layer by itself: basemap plus current layer only, other design layers excluded.
- Preview edits flow as View intent, Controller command, Model draft update, Controller resolved preview render model, embedded globe viewer mirror.
- Draft editing uses structural sharing. Active project stays untouched until save.
- Save persists draft first, then swaps active reference atomically and clears draft. Persistence failure leaves active untouched, draft intact, and error in Model.
- Discard drops the draft reference.
- Undo and redo apply to draft edits only. Save, discard, and activation clear history.
- One history entry per Controller command. Coalescing requires identical draft layer id, field path, and command type on consecutive commands.
- Coalescing ends on different command, blur intent, selection change, preview toggle, undo, redo, save, or discard. No time window.
- Array index is removed from label identity before any project file exists.
- Country label id uses valid `isoA3`, else slug of long name or name plus label coordinates rounded to three decimals.
- Place label id uses slug of ASCII name or name, slug of country, and coordinates rounded to three decimals.
- Slug form is lowercase ASCII letters and digits separated by single hyphens. Negative zero coordinate form is `0.000`.
- Catalogue construction asserts label id uniqueness. Duplicate identity is a data error, never silent suffixing.
- Controller commands cover project create, activate, import, replace, export, delete, save draft, discard draft, layer select, add, delete, move, rename, visible, opacity, label rule add, remove, preview label toggle, set `baseMap`, set preview mode, undo, redo, camera changed, and label picked.


- Layer Designer first slice is a fullscreen layer project editor with embedded globe preview. Alpha graph mode is a Design Layer mode in the SpatialNode reference pattern, entered through pinned Snapshots and the load, style, output template.
- Alpha has no separate non-graph Dataset Design Layer kind. Simple Dataset rendering is the load, style, output template, so the simple case does not require manual graph building.
- Data section Add to Designer creates a graph Design Layer in the draft if a draft exists, else starts a draft from the active project. With no active project, it prompts to create or activate a Layer Project first and keeps the Snapshot pinned.
- Designer Add Graph Layer load node picker lists pinned Snapshots only. Pin from Catalog inside Designer uses the same catalog state as Data Integrator, then selects the new Snapshot.
- Graph load node references Snapshot by `snapshotId`, `contentHash`, and `catalogEntryId`. Missing Snapshot or hash mismatch is an explicit error, never a silent live refetch.
- Alpha Dataset graph output renders points only. Template style is constant color and size by default, optional color-by categorical field, optional size-by numeric field, with legend and attribution in the output. No choropleth in alpha.
- Polygon shader packages remain future advanced portrayal, not an alpha Dataset path.
- No Qt dependency enters the web app. No Python dependency enters the alpha critical path.
- Pyodide is a gated possibility for a future graph compute node only: lazy-loaded in a worker after explicit user enable, never in Designer UI, data adapters, persistence, or shell startup.
- Pyodide prototype gate requires measured bundle size, startup, memory, and iPad performance, a deterministic result and error contract, and a TypeScript or Rust fallback node with the same ports. Until the gate passes, no Pyodide code ships in alpha.
- Model owns the graph of typed nodes and connections. View renders the node canvas. Controller handles gestures.
- Node types: load, transform, filter, derive, join, aggregate, cluster, style, and output.
- Port types include Dataset, Geometry, Table, Coverage, Style, and Scalar.
- Connection validation and cycle rejection happen before Model admission.
- Execution uses event-driven dirty propagation downstream from changed nodes.
- Graph execution FSM states include idle, running, error, and complete.
- Worker and Rust WASM nodes report through typed result and error events. Graph load reads the Snapshot artifact, not the network.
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

Data Layer Designer edits:

1) The "Add layer from Dataset Catalog" button creates a new layer based upon the currently represented and filtered data in the Dataset Catalog Explorer.

2)  a) Change the "Inspector" panel of the Data Layer Designer to "Presentation".

 b) In the "Presentation" panel of the Data Layer Designer, provide a top-tier color picker for the user to be able to set the color of the data points for the selected layer.

c) Add click tooltip functionality. Clicking a data point
disk toggles a rectangular information box with its bottom
center just above that point. Clicking the same point hides
the box, clicking another point moves it, and clicking empty
space hides it. No hover hit testing runs for tooltips. The
"Presentation" panel has an "Enable Tooltips" button below
which is a region in the "Presentation" panel that allows
the user to decide which row data to include in the box.

d) In the "Presentation" panel of the Data Layer Designer, add a button to "Enable K-Means Clustering" Use the Elbow Method (plotting within-cluster sum of squares) or Silhouette Score to pick the best value. Making the size of each cluster data disk proportional to the data points it replaces. When clustering is enabled, tooltips go off, at least for now until we can come up with a reasonable tooltip associated with a cluster disk.  Add a "K-Means Clustering Visual Scale" where the scaling for the clusters can be set across all clusters in a  layer.  Clustering hides all data points and buckets the data points in visual clusters sized according to the number of data points they represent.

One ammendment before you perform these edits, is to allow the users to manually override the number of clusters after the automatic number was calculated with a  + and - button interface if they wish.

3) Rename "Data Layer Designer" to "Data Designer"

4) Update the schema for saving the "Data Designer" projects and their layers.

5) All schema metadata for a particular Data Designer project also gets shown as url parameters in the location url. Add the universal share icon, the one used on most websites which will copy the url with all the data designer project parameters to the user's clipboard for sharing.

## 11. Persistence, Export, and Report

- Designer Layer Projects persist in IndexedDB. Snapshots, graphs, and annotations persist as schema versioned local artifacts. Runtime view state is Model only and is not saved project data.
- Snapshot is a separate IndexedDB artifact referenced by graph load nodes. Inactive Snapshot payloads stay out of Model until a referencing project activates.
<!-- designer-persistence -->
- Designer project storage is IndexedDB through a Controller storage adapter.
- IndexedDB is evictable local storage, not durable storage, especially on iPad.
- Controller requests persistent storage where the browser allows it. Model carries storage status.
- Catalogue metadata records are separate from project payload records and write in the same IndexedDB transaction.
- Catalogue metadata includes id, name, updated time, schema version, and optional `sourceProjectId`.
- `sourceProjectId` is catalogue metadata only and never enters the project file.
- Local data clearance is clean, visible, and separated into four levels in a Storage panel in Data, mirrored in the Designer storage area and never buried in a menu.
- Clear preview cache removes temporary preview rows, search results, and sampled points. It keeps Snapshots, Layer Projects, and Catalogue Metadata.
- Clear fetched data removes all pinned Snapshots and Dataset artifacts. It keeps Layer Projects and Catalogue Metadata.
- Clear Designer projects removes Layer Projects, drafts, and Catalogue Metadata. It keeps fetched Snapshots.
- Clear all local data removes preview cache, Snapshots, Layer Projects, drafts, and Catalogue Metadata. It does not clear the app shell or bundled Natural Earth basemap.
- Each clearance button shows count and size where known, is disabled when empty, and confirmation names exactly what is removed and what is kept. Clear fetched data confirmation lists affected Layer Projects before removal. Referencing graph layers then show explicit missing Snapshot error, never silent refetch.
- Project export and import are first slice requirements. Export is the durable copy the user controls.
- Project file is a single JSON document with top level `schemaVersion`, metadata `id`, `name`, `createdAt`, `updatedAt`, project `baseMap`, ordered design layers, and embedded `snapshots` plus `catalogEntries` provenance when graph layers reference Snapshots.
- Project export embeds referenced Snapshots and Catalog Entry provenance by default. Import restores Snapshots as local copies, preserves content hash and source identity, and remaps graph references.
- Author provenance is deferred. Dataset provenance from Catalog Entry and Snapshot is not deferred. Credentials never enter the project file.
- Import creates a copy with a new id by default, with Snapshot local ids remapped. Replace is explicit and separate. Silent overwrite is prohibited.
- Newer unknown `schemaVersion` is rejected. Best effort loading is prohibited.
- Older known schema versions migrate stepwise through Controller before activation.
- Unknown layer kinds inside a known schema are preserved opaque, marked unsupported, blocked from preview and editing, and round tripped on export.
- Stored artifacts carry schema version. Migrations are Vitest-verified before release.
- Import validates schema and license notices before Model admission.
- Import conflicts follow copy by default and explicit replace only.
- Layer export includes GeoJSON plus metadata, license, attribution, and provenance.
- Globe image export writes PNG with basemap and Layer attribution rendered into the image.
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

- Vitest covers Model logic, FSM transitions, Catalog Entry manifests, artifact round-trips, and graph execution.
- Lint enforces MVC import boundaries and bans timeout-based coordination where practical.
- Strict TypeScript governs Model contracts, worker messages, and Catalog Entry manifests.
- Rendered changes require human e2e dev-server inspection before commit.
- Device-facing rendered changes require iPad inspection before commit.
- Accessibility checks cover keyboard flow, visible focus, contrast, and table alternatives.
- iPad performance budgets cover frame time, texture memory, worker time, and bundle size.
- Numeric performance budgets freeze after the shell and globe baseline ticket measures real devices.
- Security checks cover token handling, proxy origin allowlist, and candidate issue payload limits.
- No gate passes on fake data, silent fallback, or unverified badge state.
<!-- designer-quality-gates -->
- Designer gates cover structural sharing reference equality, save failure atomicity, activation blocked by draft, import copy identity, newer schema rejection, unknown layer kind preservation, unknown OSM style preservation, preview isolation, and event-only coalescing.
- Architecture gate proves View does not import Model or Controller storage adapters.

## 15. Tracer Ticket Order

GitHub issues are the canonical tracer order. Each item number matches its issue number.
Designer project baseline is implemented before Tracer 3: Layer Project schema, IndexedDB catalogue, activation, draft structural sharing, preview isolated design layer, undo and redo, export and import.

1. Foundation and gates (#1): devcontainer, pnpm, Vite, TypeScript, MVC skeleton, Vitest, and lint.
2. Shell and globe parity (#2): Hyperspace shell, Babylon globe, WebGPU and WebGL2 paths, basemap fallback, fullscreen.
3. Datasette tracer (#3): Catalog Entry manifest and validator, global power plants Dataset, Datasette-style preview exploration with facets, filters, sort, pagination, shareable URL state, and source query export, Snapshot pin, and data worker parse and hash.
4. Data Integrator catalog (#4): catalog taxonomy, static GeoJSON entry, Zenodo curated entries and constrained live search, schema, license allowlist, attribution, provenance, and manual update check.
5. Graph Designer mode (#5): pinned Snapshot load node, load style output template, filter, derive, style, output, inspector, point rendering, and k-means example as a Design Layer mode.
6. Linked views and measurement (#6): table, chart, selection sync, annotation, geodesic measurement.
7. Persistence and export completion (#7): GeoJSON, globe image PNG, Markdown and HTML report.
8. Candidate flow (#8): validation, duplicate search, authorization, exchange proxy, and prefilled-form fallback.
9. Satellite measurement (#9): STAC discovery, coverage sampling node, and zonal statistics output.
10. PWA, branding, README, and Pages cutover (#10) with deployment verification.

## 16. Open Questions

- Self-hosted OSM tile provider, terms, and attribution placement before production.
- Exact Datasette endpoint and schema for the global power plants Dataset.
- Catalog Entry manifest field freeze after Datasette, static GeoJSON, and Zenodo tracers prove `schemaVersion` 1.
- Exact static GeoJSON endpoint, CORS, license, attribution, and schema for the alpha point and time entry.
- Zenodo API and file download CORS probe result from the deployed Pages origin, plus curated Zenodo seed record versions and files.
- Numeric iPad performance budgets after baseline device measurement.
- Legacy parity checklist from the index.html audit before shell replacement.
- OpenSigmaData categories and interchange specification.
- First satellite collection, coverage adapter, and zonal statistics method.
- Exchange proxy hosting target and origin allowlist values.
<!-- designer-open-questions -->

## 17. Non-Goals

- No hosted Project backend in the first adaptation.
- No anonymous or bot candidate submission.
- No Three.js or Qt in the web app. No Python runtime in alpha. Pyodide only through the future graph compute node gate.
- No live Data Source node in the Designer graph. Load node accepts pinned Snapshots only.
- No truncated pin, inferred license, or silent schema repair.
- No non-point Dataset rendering or choropleth in alpha.
- No silent Dataset refresh under an existing Layer.
- No timeout-based state coordination.
- No badge, shield, or README claim without a live source.
