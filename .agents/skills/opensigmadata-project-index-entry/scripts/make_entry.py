#!/usr/bin/env python3
"""Generate one OpenSigmaData GeoSigma project index entry."""

import argparse
import hashlib
import json
import re
import sys
import unicodedata
from datetime import datetime
from pathlib import Path, PurePosixPath

FORMAT = "geosigma-project-metadata"
GENERIC_STEMS = {"export", "geosigma-project", "project", "untitled"}
GENERIC_TAGS = {"data", "geosigma", "project"}
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

def fail(message):
    raise SystemExit("ERROR: " + message)

def need_dict(value, label):
    if not isinstance(value, dict):
        fail(label + " must be a JSON object")
    return value

def need_text(value, label):
    if not isinstance(value, str) or not value.strip():
        fail(label + " must be a non-empty string")
    if value != value.strip():
        fail(label + " must not have outer whitespace")
    return value

def need_int(value, label):
    if type(value) is not int:
        fail(label + " must be an integer")
    return value

def slugify(text):
    text = unicodedata.normalize("NFKD", text)
    text = text.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower())
    return slug.strip("-")[:64].strip("-")

def need_slug(value, label):
    if len(value) > 80 or not SLUG.fullmatch(value):
        fail(label + " must be lowercase kebab-case: " + repr(value))
    return value

def check_path(value):
    if "\\" in value or ":" in value or "//" in value:
        fail("path must be a relative POSIX path")
    if value.startswith("./"):
        fail("path must be a relative POSIX path")
    path = PurePosixPath(value)
    if path.is_absolute() or not path.parts:
        fail("path must be relative to geosigma/index.json")
    if any(part in {"", ".", ".."} for part in path.parts):
        fail("path has an empty, dot, or dot-dot segment")
    if path.suffix != ".json":
        fail("path must end in lowercase .json")
    stem = need_slug(path.stem, "path filename stem")
    if stem == "index":
        fail("path must not be the catalog index.json")
    for part in path.parts[:-1]:
        need_slug(part, "path directory segment")
    return value, stem

def clean_description(value):
    text = " ".join(value.split())
    if re.search(r"\b(todo|tbd|lorem)\b", text.lower()):
        fail("description contains placeholder text")
    if text.endswith(("!", "?")):
        fail("description must end in a period")
    if not text.endswith("."):
        text += "."
    if not 12 <= len(text) <= 160:
        fail("description must be 12 to 160 characters")
    return text

def clean_tags(value):
    tags = []
    for raw in value.split(","):
        tag = raw.strip().lower().replace("_", "-")
        tag = tag.replace(" ", "-")
        tag = re.sub(r"-+", "-", tag).strip("-")
        need_slug(tag, "tag")
        if tag in GENERIC_TAGS:
            fail("tag is too generic: " + tag)
        if tag in tags:
            fail("duplicate tag: " + tag)
        tags.append(tag)
    if not 2 <= len(tags) <= 5:
        fail("provide 2 to 5 tags")
    return sorted(tags)

def check_date(value, label):
    text = need_text(value, label)
    if "T" not in text:
        fail(label + " must be an ISO date-time")
    candidate = text[:-1] + "+00:00" if text.endswith("Z") else text
    try:
        parsed = datetime.fromisoformat(candidate)
    except ValueError:
        fail(label + " must be an ISO date-time")
    if parsed.tzinfo is None:
        fail(label + " must include a timezone")
    return text, parsed

def load_json(raw, label):
    try:
        value = json.loads(raw.decode("utf-8"))
    except UnicodeDecodeError:
        fail(label + " must be UTF-8 JSON")
    except json.JSONDecodeError as error:
        fail(label + " is invalid JSON at line " + str(error.lineno))
    return need_dict(value, label)

def check_index(index_file, entry_id, path, project_id):
    try:
        raw = Path(index_file).read_bytes()
    except OSError as error:
        fail("cannot read index: " + str(error))
    index = load_json(raw, "index")
    if index.get("format") != "geosigma-project-index":
        fail("index format must be geosigma-project-index")
    version = index.get("formatVersion")
    if type(version) is not int or version != 1:
        fail("index formatVersion must be integer 1")
    projects = index.get("projects")
    if not isinstance(projects, list):
        fail("index projects must be an array")
    for number, raw_entry in enumerate(projects, 1):
        entry = need_dict(raw_entry, "index entry " + str(number))
        project = entry.get("project")
        if isinstance(project, dict):
            old_project_id = project.get("id")
        else:
            old_project_id = None
        same_identity = (
            entry.get("id") == entry_id
            and entry.get("path") == path
            and old_project_id == project_id
        )
        if same_identity:
            print(
                "WARNING: same identity exists; output replaces it.",
                file=sys.stderr,
            )
        elif entry.get("id") == entry_id:
            fail("entry id already exists in index: " + entry_id)
        elif entry.get("path") == path:
            fail("path already exists in index: " + path)
        elif old_project_id == project_id:
            fail("project.id already exists in index")

def main():
    parser = argparse.ArgumentParser(
        description="Generate one OpenSigmaData index entry."
    )
    parser.add_argument("artifact", help="GeoSigma project JSON")
    parser.add_argument("--path", help="path relative to index.json")
    parser.add_argument("--id", dest="entry_id", help="catalog entry id")
    parser.add_argument("--description", required=True)
    parser.add_argument("--tags", required=True, help="comma-separated")
    parser.add_argument("--index", help="existing geosigma/index.json")
    args = parser.parse_args()

    artifact_file = Path(args.artifact)
    try:
        raw = artifact_file.read_bytes()
    except OSError as error:
        fail("cannot read artifact: " + str(error))
    artifact = load_json(raw, "artifact")
    artifact_format = need_text(artifact.get("format"), "artifact.format")
    format_version = need_int(
        artifact.get("formatVersion"), "artifact.formatVersion"
    )
    schema_version = need_int(
        artifact.get("schemaVersion"), "artifact.schemaVersion"
    )
    actual = (artifact_format, format_version, schema_version)
    if actual != (FORMAT, 1, 2):
        fail("unsupported artifact format, formatVersion, or schemaVersion")
    project_id = need_text(artifact.get("id"), "artifact.id")
    project_name = need_text(artifact.get("name"), "artifact.name")
    created_at, created = check_date(
        artifact.get("createdAt"), "artifact.createdAt"
    )
    updated_at, updated = check_date(
        artifact.get("updatedAt"), "artifact.updatedAt"
    )
    if updated < created:
        fail("artifact.updatedAt precedes artifact.createdAt")
    layers = artifact.get("layers")
    if not isinstance(layers, list) or not layers:
        fail("artifact.layers must be a non-empty array")

    layer_names = []
    dataset_count = 0
    point_total = 0
    for number, raw_layer in enumerate(layers, 1):
        layer = need_dict(raw_layer, "layer " + str(number))
        layer_names.append(need_text(layer.get("name"), "layer name"))
        kind = need_text(layer.get("kind"), "layer kind")
        if kind == "dataset-catalog":
            dataset_count += 1
            payload = need_dict(layer.get("payload"), "layer payload")
            points = need_int(
                payload.get("pointCount"), "payload.pointCount"
            )
            if points < 0:
                fail("payload.pointCount must not be negative")
            point_total += points

    path, stem = check_path(args.path or artifact_file.name)
    if args.entry_id:
        entry_id = need_slug(args.entry_id, "entry id")
    elif stem in GENERIC_STEMS:
        entry_id = slugify(project_name) or "project"
        entry_id = need_slug(entry_id, "entry id")
    else:
        entry_id = stem
    description = clean_description(args.description)
    tags = clean_tags(args.tags)
    if args.index:
        check_index(args.index, entry_id, path, project_id)

    entry = {
        "id": entry_id,
        "path": path,
        "description": description,
        "tags": tags,
        "project": {
            "id": project_id,
            "name": project_name,
            "createdAt": created_at,
            "updatedAt": updated_at,
        },
        "artifact": {
            "format": artifact_format,
            "formatVersion": format_version,
            "schemaVersion": schema_version,
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
        },
        "summary": {
            "layerCount": len(layers),
            "datasetLayerCount": dataset_count,
            "totalPointCount": point_total,
            "layerNames": layer_names,
        },
    }
    print(json.dumps(entry, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    main()
