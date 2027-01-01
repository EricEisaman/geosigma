import {
  checkProjectCatalogArtifact,
  parseProjectCatalogIndex,
  projectCatalogEntryUrl,
  projectCatalogIndexUrl,
  type ProjectCatalogEntry,
  type ProjectCatalogIndex,
} from "../model/project-catalog";
import {
  parseProjectExportArtifact,
  type SharedProjectRestore,
} from "../model/layer-project";

export type ProjectCatalogResponse = {
  readonly ok: boolean;
  readonly status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
};

export type ProjectCatalogFetch = (
  url: string,
  init?: { readonly signal?: AbortSignal },
) => Promise<ProjectCatalogResponse>;

export type ProjectCatalogClientOptions = {
  readonly fetch: ProjectCatalogFetch;
  readonly indexUrl?: string;
  readonly signal?: AbortSignal;
  readonly sha256?: (
    bytes: ArrayBuffer,
  ) => Promise<string>;
};

export type ProjectCatalogResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

function fail<T>(
  error: string,
): ProjectCatalogResult<T> {
  return { ok: false, error };
}

function errorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error && error.message
    ? error.message
    : fallback;
}

async function sha256Hex(
  bytes: ArrayBuffer,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    bytes,
  );
  return [...new Uint8Array(digest)]
    .map((byte) =>
      byte.toString(16).padStart(2, "0"),
    )
    .join("");
}

async function fetchBytes(
  url: string,
  options: ProjectCatalogClientOptions,
  label: string,
): Promise<ProjectCatalogResult<ArrayBuffer>> {
  try {
    const response = await options.fetch(
      url,
      options.signal === undefined
        ? undefined
        : { signal: options.signal },
    );
    if (!response.ok) {
      return fail(
        label +
          " request failed with HTTP " +
          String(response.status) +
          ".",
      );
    }
    return {
      ok: true,
      value: await response.arrayBuffer(),
    };
  } catch (error) {
    return fail(
      errorMessage(error, label + " request failed."),
    );
  }
}

function parseJson(
  bytes: ArrayBuffer,
  label: string,
): ProjectCatalogResult<unknown> {
  try {
    const text = new TextDecoder().decode(bytes);
    return {
      ok: true,
      value: JSON.parse(text) as unknown,
    };
  } catch {
    return fail(label + " is not valid JSON.");
  }
}

export async function fetchProjectCatalogIndex(
  options: ProjectCatalogClientOptions,
): Promise<ProjectCatalogResult<ProjectCatalogIndex>> {
  const url =
    options.indexUrl ?? projectCatalogIndexUrl;
  const fetched = await fetchBytes(
    url,
    options,
    "Project catalog index",
  );
  if (!fetched.ok) return fetched;
  const parsed = parseJson(
    fetched.value,
    "Project catalog index",
  );
  if (!parsed.ok) return parsed;
  const result = parseProjectCatalogIndex(parsed.value);
  return result.ok
    ? { ok: true, value: result.index }
    : fail(result.error);
}

export async function fetchProjectCatalogRestore(
  entry: ProjectCatalogEntry,
  options: ProjectCatalogClientOptions,
): Promise<
  ProjectCatalogResult<SharedProjectRestore>
> {
  if (!entry.available) {
    return fail(
      entry.unavailableReason ??
        "Catalog artifact is not available.",
    );
  }
  const url = projectCatalogEntryUrl(
    entry,
    options.indexUrl ?? projectCatalogIndexUrl,
  );
  const fetched = await fetchBytes(
    url,
    options,
    "Catalog artifact",
  );
  if (!fetched.ok) return fetched;
  const bytes = fetched.value;
  if (bytes.byteLength !== entry.artifact.bytes) {
    return fail(
      "Catalog artifact size does not match " +
        "the index.",
    );
  }
  let digest: string;
  try {
    digest = await (options.sha256 ?? sha256Hex)(
      bytes,
    );
  } catch (error) {
    return fail(
      errorMessage(
        error,
        "Catalog artifact checksum failed.",
      ),
    );
  }
  const parsed = parseJson(bytes, "Catalog artifact");
  if (!parsed.ok) return parsed;
  const check = checkProjectCatalogArtifact(
    entry,
    parsed.value,
    bytes.byteLength,
    digest,
  );
  if (!check.ok) return fail(check.error);
  const artifact = parseProjectExportArtifact(
    parsed.value,
  );
  if (artifact === null) {
    return fail(
      "Catalog artifact format is not supported.",
    );
  }
  if (!artifact.ok) return fail(artifact.error);
  if (artifact.restore.project.id !== entry.project.id) {
    return fail(
      "Catalog artifact project id does not " +
        "match the index.",
    );
  }
  return { ok: true, value: artifact.restore };
}
