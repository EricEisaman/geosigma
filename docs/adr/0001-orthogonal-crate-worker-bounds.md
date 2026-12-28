# Orthogonal crate and worker bounds

Each compute crate owns one computational bound and runs in exactly one
dedicated worker. The kernel is shared library code and has no worker.
Compute crates depend only on the kernel, never on each other. The
Controller orchestrates workers, the Model owns state and rules, and the
View only renders.

| Crate | Bound | Worker |
| --- | --- | --- |
| geosigma-kernel | Shared types and protocol primitives | None |
| geosigma-tiles | Tile addressing, LOD selection, viewport culling | Tile worker |
| geosigma-geometry | Spherical geometry, densification, clipping, triangulation prep | Geometry worker |
| geosigma-labels | Label placement and collision | Label worker |
| geosigma-query | Spatial filtering and aggregation | Query worker |

Label design resolution stays in the TypeScript Model. Rust labels handles
placement and collision only.

Contract caveat: the Model resolves designer layers into a visible label set first. The label worker receives only that resolved set, returns placement and collision results, and can never change visibility.

Boundary: wasm-bindgen per compute crate. The kernel stays bindgen free and pure Rust cores stay native testable. Wrappers are thin boundary functions only.
