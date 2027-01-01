---
name: opensigmadata-project-index-entry
description: >-
  Generate one validated entry for OpenSigmaData geosigma/index.json
  from a GeoSigma metadata project JSON file. Use when asked to
  catalog, publish, register, or prepare a GeoSigma project artifact
  for OpenSigmaData, or to derive its index entry, description, tags,
  path, checksum, or summary.
---

# OpenSigmaData Project Index Entry

Generate exactly one JSON object for the `projects` array in
OpenSigmaData `geosigma/index.json`. The OpenSigmaData affiliate
inserts or replaces that entry in their separate repository.

## Inputs

- Required: the exact GeoSigma project JSON artifact to publish.
- Optional: the existing `geosigma/index.json`, for collision checks
  and tag reuse.
- Optional: user-specified path, entry id, description, or tags.

Resolve the generator relative to this file:
`scripts/make_entry.py`. Do not assume the current directory is the
skill directory or the GeoSigma repository.

## Rules that protect identity

- Treat the artifact bytes as immutable. Do not reformat,
  pretty-print, normalize line endings, or regenerate it after
  generating the entry. If it changes, rerun the generator.
- Support only `geosigma-project-metadata`, `formatVersion` 1, and
  `schemaVersion` 2. For any other project JSON, stop and request a
  GeoSigma metadata export instead of converting it by hand.
- Treat project `name` as display text only. Names are not unique.
- Keep three identities separate: catalog entry `id`, relative
  artifact `path`, and artifact `project.id`.
- Never hand-copy project identity, dates, counts, layer names, byte
  size, or SHA-256. The script derives them from the artifact.
- Return the entry only, not the whole index, unless explicitly
  asked to edit or produce `index.json`.

## Workflow

1. Confirm the input file is the exact artifact that will be
   published beside `geosigma/index.json`.
2. Inspect the project name, layer names, layer kinds, and counts
   only to choose the path, description, and tags. Do not edit the
   artifact.
3. Choose the relative path and, only when needed, entry id.
4. Write one factual description and 2 to 5 specific tags.
5. Run the generator. Pass `--index` whenever the existing index is
   available.
6. Return the script JSON unedited, with brief notes on the chosen
   path, description, tags, and collision-check status.

## Path and entry id

- `path` is relative to `geosigma/index.json`, not the local input
  path. Prefer a flat slug filename such as `big-power.json`.
- Use the artifact filename when it is already a lowercase kebab-case
  `.json` filename and is not generic.
- If the input filename is generic or unsafe, choose a slug filename
  and state that the artifact must be published under exactly that
  path.
- Never use an absolute path, URL, `..`, backslash, or `index.json`.
  Use a subdirectory only when the affiliate already has that
  convention.
- Let entry `id` default to the path filename stem. Override it only
  for an established catalog identity or a collision.
- If the id or path collides with a different project, choose a
  meaningful distinguishing slug and report the change. Do not append
  a random suffix or hash when a meaningful qualifier exists.
- If the generator warns that the same identity already exists, the
  output replaces that entry. Do not present it as a second entry.

## Description

Write one sentence, 12 to 160 characters, ending in a period. State
what the project contains using only the artifact and user context.
Mention theme, geography, or layer type when evident. Avoid
marketing claims, unsupported conclusions, and merely repeating the
project name.

Good: `Power-plant dataset layers for eight countries and regions.`

Weak: `Big Power project.` or `Explore amazing energy data!`

## Tags

Provide 2 to 5 lowercase kebab-case tags. Prefer specific theme,
domain, geography, or data-type tags. Reuse existing index tags when
available instead of inventing synonyms. Do not use generic tags
such as `geosigma`, `project`, or `data`, and do not tag every layer
or country unless that breadth is the project's central subject.

Example: `energy,infrastructure,power-plants`

## Run the generator

Run `scripts/make_entry.py` relative to this skill directory with:

- the artifact JSON path as the positional argument
- `--path` set to the relative artifact path
- `--description` set to the quoted one-sentence description
- `--tags` set to comma-separated tags
- `--index` set to the existing index path when available

Omit `--index` only when the existing index is unavailable, and say
the collision check was not performed. Add `--id` only when the
default path stem is not the intended catalog identity.
Standard output is the entry JSON. Warnings on standard error are
not part of the entry.

## Derived fields

The script copies `project.id`, `project.name`, `createdAt`, and
`updatedAt` exactly. It records the artifact format, versions,
exact byte count, and SHA-256 of the exact input bytes.

In `summary`, `layerCount` counts every layer,
`datasetLayerCount` counts layers whose `kind` is
`dataset-catalog`, and `totalPointCount` sums
`payload.pointCount` for dataset-catalog layers only.
`layerNames` preserves artifact layer order. Do not adjust these
values to match the description or tags.

## If asked to insert the entry

- Insert it into `projects`, or replace the existing entry when the
  generator reports the same identity.
- Preserve other entries and their order unless the repository has a
  known sorting convention.
- Validate `index.json` as JSON after editing.
- Confirm the artifact exists at `path` relative to `index.json`
  and its bytes are unchanged. If they changed, rerun the generator.
- Do not commit, push, or publish unless the user asks and the
  repository workflow permits it.

## Failure handling

- On `ERROR`, fix the artifact or choices and rerun. Never bypass
  the generator by hand-writing the entry.
- On an unsupported artifact, request a GeoSigma metadata export.
- On a collision with a different project, choose a meaningful
  distinguishing path or id, or ask the owner when the intended
  identity is ambiguous.
- When the subject is unclear, choose the best-supported description
  and tags and state the assumption. Ask only when the artifact and
  user context do not reveal the subject, or when the path decision
  belongs to the owner.
- When no index is available, proceed only if an unchecked entry is
  acceptable, and label it unchecked.

## Final check

- The input is the exact artifact bytes to publish.
- The artifact format and versions are supported.
- Path and entry id are lowercase kebab-case.
- Collision status is known or explicitly unchecked.
- Description is factual and tags are specific.
- Output JSON came from the generator and was not edited.
- The response contains one entry, not an invented whole index.

## Example choices

For a `Big Power` artifact containing power-plant dataset layers for
eight countries and regions, choose path `big-power.json`,
description `Power-plant dataset layers for eight countries and
regions.`, and tags `energy,infrastructure,power-plants`. Let the
generator derive identity, checksum, counts, and layer names. Do not
copy example values to another artifact.
