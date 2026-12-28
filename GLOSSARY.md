# GeoSigma

GeoSigma is a geospatial data environment where students, teachers, and researchers explore **Datasets** as **Layers** on a globe. Its language stays plain and greppable so the domain can be searched, taught, and extended.

## Language

**Data Source**:
An external origin that **Datasets** are imported from, such as a Datasette instance, a file, or an OpenSigmaData directory.
_Avoid_: Feed, endpoint

**Dataset**:
Records imported from a **Data Source** into a **Project**, carrying their schema and provenance.
_Avoid_: Table, collection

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
_Avoid_: Project index, project list state
