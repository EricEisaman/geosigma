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
- Preserve the existing clean responsive Hyperspace UI pattern. Fullscreen and PWA support follow 【entity-Microsoft Edge¦canonical_name=Microsoft Edge】 best practices.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
