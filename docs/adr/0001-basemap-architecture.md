# ADR 0001 Basemap Architecture

Status: Accepted
Date: 2026-12-28

## Context

The globe sphere was monochromatic.
Drag direction could not be judged.
Spec requires OSM primary, NE fallback.

## Decision

- OSM vector tiles are the primary basemap.
- Planetiler builds tiles for sovereignty.
- PMTiles is the tile artifact format.
- Martin serves tiles to the app.
- Babylon is the sole 3D renderer.
- MapLibre style JSON is style contract.
- No MapLibre renderer in the app path.
- First artifact is prebuilt planet PMTiles.
- Schema is Protomaps basemap schema.
- First extract ceiling is z8.
- Style contract is Protomaps dark style.
- Unsupported style paint is reported.
- Martin runs in codespace first.
- Deployment shape is app plus Martin unit.
- Adapter endpoint lives in manifest.
- Pin file records build and SHA256.
- Mirror keeps verified pinned bytes.
- Triangulate tiles once on CPU, cached.
- Tile coordinates stay in geometry buffers.
- Vertex shader drapes geometry on sphere.
- Rust WASM worker decodes MVT tiles.
- Rust WASM worker triangulates MVT tiles.
- Labels use SDF glyph pages on demand.
- Latin Cyrillic Greek pages are bundled.
- LOD starts single zoom, interface for mixed.
- Mixed zoom by screen error is target.
- Per-tile failure degrades, not global.
- Global fallback only when source fails.
- Retry is a user event, never a timer.
- NE 50m countries and places are fallback.
- NE artifact is TopoJSON in the repo.
- NE renders through same Babylon path.
- Helper fetches NE and records provenance.
- Attribution line persists on canvas.
- Attribution text is state aware.
- First slice is NE fallback map.
- TS decode once, worker contract signature.

## Rejected options

- Raster texture sphere: texture ceiling.
- MapLibre renderer: second renderer.
- Canvas texture tracer: not chosen.
- Incremental layer build: not chosen.
- NE raster fallback: second render path.
- Timer retry: violates event rule.
- PMTiles in git: clone weight.

## Consequences

- Martin becomes deployment responsibility.
- Planetiler pipeline runs in parallel.
- z8 caps first extract detail.
- Style paint support stays explicit.
- Worker contract becomes a boundary.
- Label collision needs its own design.
- Fallback ships before OSM tiles.
