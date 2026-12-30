# GeoSigma

GeoSigma is a geospatial data environment where students, teachers, and researchers explore **Datasets** as **Layers** on a globe. Its language stays plain and greppable so the domain can be searched, taught, and extended.

## Language

**Data Source**:
An external origin that **Datasets** are obtained from, such as a Datasette instance, the Zenodo repository, a static file URL, or an OpenSigmaData directory.
_Avoid_: Feed, endpoint

**Catalog Entry**:
A validated manifest describing one obtainable **Dataset** query, file, or record version, with category, access kind, format, geometry kind, schema, license, attribution, provenance, and snapshot policy. It carries no data rows.
_Avoid_: Listing, Catalogue Metadata

**Dataset**:
A versioned, described collection obtained from a **Data Source** through a **Catalog Entry**, carrying schema and provenance. Preview does not make it a Designer input.
_Avoid_: Table, collection

**Snapshot**:
An immutable local artifact created by pinning a **Dataset**, holding rows, schema, geometry, provenance, fetch time, and content hash. Only a **Snapshot** enters a Layer Designer graph load node.
_Avoid_: Cache, copy

**Pin**:
The explicit user action that fetches a **Catalog Entry** into a **Snapshot**. Refresh pins a new **Snapshot** and never mutates the old one.
_Avoid_: Import, download

**Facet**:
A value-count summary for one categorical field in the current filtered **Dataset** preview. Selecting a facet value applies an explicit filter and recomputes the other facets.
_Avoid_: Tag cloud, chart filter

**Exploration State**:
The shareable preview query state for one **Catalog Entry**: filters, facet fields, sort, and page cursor. It is not a **Snapshot** and never pins by itself.
_Avoid_: View state, hidden query

**Layer**:
A renderable, toggleable result in a **Project**, built from **Datasets**, rules, geometry, style, or plugin payload.
_Avoid_: Overlay, visualization

**Project**:
A saved workspace holding **Datasets** and **Layers**. Runtime view state lives in Model only and is not saved project data.
_Avoid_: Scene, document

**Layer Project**:
Designer project document containing metadata, project `baseMap`, and ordered **Design Layers**.
_Avoid_: Design document, layer file

**Design Layer**:
Generalized layer envelope with `id`, `name`, `kind`, `visible`, `opacity`, and `payload`.
_Avoid_: Overlay, plugin layer instance

**BaseMap**:
Project level basemap object under **Design Layers**. It is not a **Design Layer**.
_Avoid_: Basemap layer, background layer

**Draft**:
Unsaved Model branch edited by structural sharing while the active project remains untouched.
_Avoid_: Working copy, pending state

**Preview Mode**:
Model state where the embedded globe renders **BaseMap** plus the current **Design Layer** only.
_Avoid_: Isolate mode, edit mode

**Surface**:
The one globe viewer canvas currently receiving input, Globe or Designer preview. Surface and fullscreen presentation together are Model FSM state, and only Controller sends transition events.

**Catalogue Metadata**:
Lightweight local project metadata loaded at startup without loading inactive project payloads.
_Avoid_: Project index, project list state, Catalog Entry

**Clearance Level**:
One of four explicit local data removal scopes: preview cache, fetched **Snapshots**, Designer **Layer Projects** with **Catalogue Metadata**, or all local data excluding app shell and bundled Natural Earth.
_Avoid_: Cache clear, reset
