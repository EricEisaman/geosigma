import {
  layerProjectSchemaVersion,
  projectExportFormat,
  projectExportVersion,
} from "./layer-project";

export const projectCatalogIndexFormat =
  "geosigma-project-index";
export const projectCatalogIndexVersion = 1;
export const projectCatalogIndexUrl =
  "https://raw.githubusercontent.com/" +
  "EricEisaman/opensigmadata/main/" +
  "geosigma/index.json";

export type ProjectCatalogArtifact = {
  readonly format: string;
  readonly formatVersion: number;
  readonly schemaVersion: number;
  readonly bytes: number;
  readonly sha256: string;
};

export type ProjectCatalogSummary = {
  readonly layerCount: number;
  readonly datasetLayerCount: number;
  readonly totalPointCount: number;
  readonly layerNames: readonly string[];
};

export type ProjectCatalogEntry = {
  readonly id: string;
  readonly path: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly project: {
    readonly id: string;
    readonly name: string;
    readonly createdAt: string;
    readonly updatedAt: string;
  };
  readonly artifact: ProjectCatalogArtifact;
  readonly summary: ProjectCatalogSummary;
  readonly available: boolean;
  readonly unavailableReason: string | null;
};

export type ProjectCatalogIndex = {
  readonly format: typeof projectCatalogIndexFormat;
  readonly formatVersion:
    typeof projectCatalogIndexVersion;
  readonly title: string;
  readonly description: string;
  readonly projects: readonly ProjectCatalogEntry[];
  readonly skippedCount: number;
};

export type ProjectCatalogIndexResult =
  | {
      readonly ok: true;
      readonly index: ProjectCatalogIndex;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export type ProjectCatalogArtifactCheck =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly error: string;
    };

const entryIdPattern =
  /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const sha256Pattern = /^[0-9a-fA-F]{64}$/;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function text(value: unknown): string | null {
  return typeof value === "string" &&
    value.trim().length > 0
    ? value.trim()
    : null;
}

function optionalText(value: unknown): string {
  return text(value) ?? "";
}

function count(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0
    ? value
    : null;
}

function stringList(
  value: unknown,
): readonly string[] | null {
  if (!Array.isArray(value)) return null;
  const items: string[] = [];
  for (const item of value) {
    const parsed = text(item);
    if (parsed === null) return null;
    if (!items.includes(parsed)) items.push(parsed);
  }
  return items;
}

function relativeJsonPath(
  value: unknown,
): string | null {
  const path = text(value);
  if (
    path === null ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("?") ||
    path.includes("#") ||
    path.includes(":") ||
    !path.endsWith(".json")
  ) {
    return null;
  }
  const segments = path.split("/");
  return segments.some(
    (segment) =>
      segment === "" ||
      segment === "." ||
      segment === "..",
  )
    ? null
    : path;
}

function dateText(value: unknown): string | null {
  const parsed = text(value);
  return parsed !== null &&
    !Number.isNaN(Date.parse(parsed))
    ? parsed
    : null;
}

function unavailableReason(
  artifact: ProjectCatalogArtifact,
): string | null {
  if (artifact.format !== projectExportFormat) {
    return "Artifact format is not supported.";
  }
  if (
    artifact.formatVersion !== projectExportVersion
  ) {
    return "Artifact format version is not supported.";
  }
  if (
    artifact.schemaVersion !==
    layerProjectSchemaVersion
  ) {
    return "Artifact schema version is not supported.";
  }
  return null;
}

function parseEntry(
  value: unknown,
): ProjectCatalogEntry | null {
  if (!isRecord(value)) return null;
  const id = text(value.id);
  const path = relativeJsonPath(value.path);
  const tags = stringList(value.tags ?? []);
  if (
    id === null ||
    !entryIdPattern.test(id) ||
    path === null ||
    tags === null ||
    !isRecord(value.project) ||
    !isRecord(value.artifact) ||
    !isRecord(value.summary)
  ) {
    return null;
  }
  const projectId = text(value.project.id);
  const projectName = text(value.project.name);
  const createdAt = dateText(value.project.createdAt);
  const updatedAt = dateText(value.project.updatedAt);
  const artifactFormat = text(value.artifact.format);
  const formatVersion = count(
    value.artifact.formatVersion,
  );
  const schemaVersion = count(
    value.artifact.schemaVersion,
  );
  const bytes = count(value.artifact.bytes);
  const sha256 = text(value.artifact.sha256);
  const layerCount = count(value.summary.layerCount);
  const datasetLayerCount = count(
    value.summary.datasetLayerCount,
  );
  const totalPointCount = count(
    value.summary.totalPointCount,
  );
  const layerNames = stringList(
    value.summary.layerNames ?? [],
  );
  if (
    projectId === null ||
    projectName === null ||
    createdAt === null ||
    updatedAt === null ||
    artifactFormat === null ||
    formatVersion === null ||
    schemaVersion === null ||
    bytes === null ||
    bytes === 0 ||
    sha256 === null ||
    !sha256Pattern.test(sha256) ||
    layerCount === null ||
    datasetLayerCount === null ||
    datasetLayerCount > layerCount ||
    totalPointCount === null ||
    layerNames === null
  ) {
    return null;
  }
  const artifact: ProjectCatalogArtifact = {
    format: artifactFormat,
    formatVersion,
    schemaVersion,
    bytes,
    sha256: sha256.toLowerCase(),
  };
  const reason = unavailableReason(artifact);
  return {
    id,
    path,
    description: optionalText(value.description),
    tags,
    project: {
      id: projectId,
      name: projectName,
      createdAt,
      updatedAt,
    },
    artifact,
    summary: {
      layerCount,
      datasetLayerCount,
      totalPointCount,
      layerNames,
    },
    available: reason === null,
    unavailableReason: reason,
  };
}

export function parseProjectCatalogIndex(
  value: unknown,
): ProjectCatalogIndexResult {
  if (
    !isRecord(value) ||
    value.format !== projectCatalogIndexFormat
  ) {
    return {
      ok: false,
      error: "Project catalog format is not supported.",
    };
  }
  if (
    value.formatVersion !== projectCatalogIndexVersion
  ) {
    return {
      ok: false,
      error:
        "Project catalog format version is not " +
        "supported.",
    };
  }
  if (!Array.isArray(value.projects)) {
    return {
      ok: false,
      error:
        "Project catalog projects must be an array.",
    };
  }
  const projects: ProjectCatalogEntry[] = [];
  const entryIds = new Set<string>();
  const projectIds = new Set<string>();
  let skippedCount = 0;
  for (const item of value.projects) {
    const entry = parseEntry(item);
    if (
      entry === null ||
      entryIds.has(entry.id) ||
      projectIds.has(entry.project.id)
    ) {
      skippedCount += 1;
      continue;
    }
    entryIds.add(entry.id);
    projectIds.add(entry.project.id);
    projects.push(entry);
  }
  return {
    ok: true,
    index: {
      format: projectCatalogIndexFormat,
      formatVersion: projectCatalogIndexVersion,
      title:
        optionalText(value.title) ||
        "GeoSigma Projects",
      description: optionalText(value.description),
      projects,
      skippedCount,
    },
  };
}

export function projectCatalogEntryUrl(
  entry: ProjectCatalogEntry,
  indexUrl: string = projectCatalogIndexUrl,
): string {
  return new URL(entry.path, indexUrl).toString();
}

export function checkProjectCatalogArtifact(
  entry: ProjectCatalogEntry,
  value: unknown,
  bytes: number,
  sha256: string,
): ProjectCatalogArtifactCheck {
  if (bytes !== entry.artifact.bytes) {
    return {
      ok: false,
      error:
        "Catalog artifact size does not match " +
        "the index.",
    };
  }
  if (
    sha256.toLowerCase() !== entry.artifact.sha256
  ) {
    return {
      ok: false,
      error:
        "Catalog artifact checksum does not match " +
        "the index.",
    };
  }
  if (!isRecord(value)) {
    return {
      ok: false,
      error: "Catalog artifact must be an object.",
    };
  }
  if (
    value.format !== entry.artifact.format ||
    value.formatVersion !==
      entry.artifact.formatVersion ||
    value.schemaVersion !==
      entry.artifact.schemaVersion
  ) {
    return {
      ok: false,
      error:
        "Catalog artifact version does not match " +
        "the index.",
    };
  }
  if (value.id !== entry.project.id) {
    return {
      ok: false,
      error:
        "Catalog artifact project id does not " +
        "match the index.",
    };
  }
  return { ok: true };
}
