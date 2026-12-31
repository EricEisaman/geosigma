# Helper Scripts

Create a helper for repeated operations.
Index every helper here when created.
Prefer helpers over fragile paste patterns.
Update this index in the same change.

## edit.mjs

Line editor for paste-safe file changes.
Modes: create, append, insert, replace, delete.
Reports limits, content lines, payload estimate.

## verify-file.mjs

Reports lines, max line, limits, placeholders, tail.
Use after every edit in the same block.

## limits.mjs

Payload limit 38, content limit 36, line limit 123.
Combined proven: 36 content at 69 characters.

## image.mjs

Sharp image query and asset generation.
Icons and favicons come from this helper.

## screenshots.mjs

Generates PWA screenshots with Sharp.
Outputs wide and narrow globe images.

## natural-earth.mjs

Fetches NE 50m countries and places.
Writes quantized TopoJSON and provenance.
Usage: node scripts/natural-earth.mjs [output-dir]
Default output: public/basemap.

## Adding Helpers

Name helpers by operation, not by task.
Keep helpers small, single purpose, explicit.
Print usage and exit nonzero on bad input.
Verify helper output in the creating block.
Index purpose, inputs, outputs, and usage.
Consider a helper before repeating a pattern.
