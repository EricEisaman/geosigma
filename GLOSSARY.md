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
A derived, renderable, toggleable result built from one or more **Datasets** in a **Project**.
_Avoid_: Overlay, visualization

**Project**:
A saved workspace holding **Datasets**, **Layers**, and view state.
_Avoid_: Scene, document
