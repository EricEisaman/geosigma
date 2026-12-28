---
name: babylon
description: Babylon.js rendering and performance for GeoSigma. Use when designing, building, reviewing, or diagnosing the globe, Layers, meshes, materials, textures, lighting, picking, engine selection, or frame performance.
---

# Babylon

Diagnose first, then spend the draw call, CPU, and VRAM budgets deliberately. Every optimization names the measured bottleneck it removes.

## GeoSigma boundaries

- Babylon imports live in the View package only. Model and Controller stay Babylon-free, gated by Vitest architecture tests and dependency rules.
- Probe WebGPU first, then fall back cleanly to WebGL2. Engine selection is an FSM event with a visible indicator.
- Intensive or potentially blocking computation runs in a standard worker or a worker integrating a custom Rust WASM module. The main thread handles orchestration, input, and rendering.
- HTML and CSS carry the 2D HUD. Babylon GUI serves 3D-projected needs only.
- Quality changes are explicit events. Readiness and adaptation come from events, never timeouts or polling.

## Performance workflow

1. Open the Inspector with `scene.debugLayer.show()` and classify the bottleneck: CPU-bound or GPU-bound.
2. Record draw calls, FPS, and engine type in dev diagnostics before changing code.
3. Apply the smallest technique below that removes the measured bottleneck.
4. Re-measure. Done when the bottleneck is gone or the budget is met, with before and after numbers reported.

Draw call budget: roughly 500 to 1000 on desktop, 100 to 300 on mobile, at 60 FPS.

## Draw calls and geometry

- Thin instances for massive static repetition: one draw call.
- Standard instances for dynamic copies needing culling, animation, or picking.
- Merge static geometry by material and spatial zone. Keep merges zoned so culling and LOD granularity survive.
- `TransformNode` for grouping and pivots.

## CPU per frame

- Freeze world matrices on static objects. Freeze materials once set.
- Set `scene.blockMaterialDirtyMechanism = true` during large scene initialization.
- Picking and collisions start off. Enable per Layer only where interaction requires it.
- Set `scene.skipPointerMovePicking = true` unless hover picking is active.
- Reserve `scene.freezeActiveMeshes()` for genuinely static views.

## Textures, lighting, resolution

- KTX2 with Basis Universal for large textures. Treat VRAM as a mobile crash budget.
- Baked lighting and IBL first. Ration dynamic lights and real-time shadows.
- Cap hardware scaling. Adjust resolution through explicit quality events.

## Physics, animation, lifecycle

- Primitive or low-poly colliders with shared shapes. Visual meshes stay visual.
- Vertex Animation Textures for crowd-scale animated entities.
- Layer disable disposes meshes, materials, textures, and particle systems. `AssetContainer` loads and unloads scene chunks cleanly.

## Engine and scene settings

- `scene.performancePriority` Intermediate by default. Aggressive only when measured.
- `SceneOptimizer` is opt-in. Its quality changes surface as FSM events.
- Bounding sphere culling for round meshes. Octree only for massive static scenes.

## Verification

- Inspector numbers reported before and after any performance change.
- Architecture gates pass: no Babylon import outside View.
- Layer enable and disable cycles leave no undisposed assets.
- Engine indicator matches the actual engine on WebGPU and WebGL2 paths.
