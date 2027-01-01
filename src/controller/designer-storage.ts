import {
  projectExportArtifact,
  type CatalogueMetadata,
  type LayerProject,
} from "../model/layer-project";
import type { DesignerEffect } from "./designer-controller";

const databaseName = "geosigma-designer";
const databaseVersion = 1;
const projectStoreName = "projects";
const catalogueStoreName = "catalogue";

export type StorageInfo = {
  readonly persisted: boolean | null;
  readonly usage: number | null;
  readonly quota: number | null;
  readonly status: "unknown" | "ready" | "error";
  readonly error: string | null;
};

function storageError(error: unknown): string {
  if (
    error instanceof DOMException &&
    error.name === "QuotaExceededError"
  ) {
    return "IndexedDB quota exceeded. Export the project before saving again.";
  }
  if (error instanceof Error) return error.message;
  return "IndexedDB storage failed.";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      databaseName,
      databaseVersion,
    );
    request.onupgradeneeded = () => {
      const database = request.result;
      if (
        !database.objectStoreNames.contains(projectStoreName)
      ) {
        database.createObjectStore(projectStoreName, {
          keyPath: "id",
        });
      }
      if (
        !database.objectStoreNames.contains(catalogueStoreName)
      ) {
        database.createObjectStore(catalogueStoreName, {
          keyPath: "id",
        });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error(storageError(request.error)));
    request.onblocked = () =>
      reject(
        new Error(
          "IndexedDB upgrade is blocked by another tab.",
        ),
      );
  });
}

function transactionDone(
  transaction: IDBTransaction,
): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(new Error(storageError(transaction.error)));
    transaction.onabort = () =>
      reject(new Error(storageError(transaction.error)));
  });
}

function requestDone<T>(
  request: IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error(storageError(request.error)));
  });
}

export function sortCatalogueMetadata(
  catalogue: readonly CatalogueMetadata[],
): readonly CatalogueMetadata[] {
  return [...catalogue].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export async function loadCatalogue(): Promise<
  readonly CatalogueMetadata[]
> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      catalogueStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(catalogueStoreName)
      .getAll();
    const catalogue =
      await requestDone<CatalogueMetadata[]>(request);
    await transactionDone(transaction);
    return sortCatalogueMetadata(catalogue);
  } finally {
    database.close();
  }
}

export async function loadProject(
  projectId: string,
): Promise<unknown | null> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      projectStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(projectStoreName)
      .get(projectId);
    const project = await requestDone<unknown>(request);
    await transactionDone(transaction);
    return project ?? null;
  } finally {
    database.close();
  }
}

export async function storeProject(
  project: LayerProject,
  catalogue: CatalogueMetadata,
): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [projectStoreName, catalogueStoreName],
      "readwrite",
    );
    transaction.objectStore(projectStoreName).put(project);
    transaction
      .objectStore(catalogueStoreName)
      .put(catalogue);
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function deleteProject(
  projectId: string,
): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [projectStoreName, catalogueStoreName],
      "readwrite",
    );
    transaction.objectStore(projectStoreName).delete(projectId);
    transaction
      .objectStore(catalogueStoreName)
      .delete(projectId);
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export type DesignerStorageSummary = {
  readonly projectCount: number;
  readonly catalogueMetadataCount: number;
  readonly designerBytes: null;
};

export async function readDesignerStorageSummary(): Promise<DesignerStorageSummary> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [projectStoreName, catalogueStoreName],
      "readonly",
    );
    const projectRequest = transaction
      .objectStore(projectStoreName)
      .count();
    const catalogueRequest = transaction
      .objectStore(catalogueStoreName)
      .count();
    const [projectCount, catalogueMetadataCount] =
      await Promise.all([
        requestDone<number>(projectRequest),
        requestDone<number>(catalogueRequest),
      ]);
    await transactionDone(transaction);
    return {
      projectCount,
      catalogueMetadataCount,
      designerBytes: null,
    };
  } finally {
    database.close();
  }
}

export async function clearDesignerProjects(): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [projectStoreName, catalogueStoreName],
      "readwrite",
    );
    transaction.objectStore(projectStoreName).clear();
    transaction.objectStore(catalogueStoreName).clear();
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function executeStoreEffect(
  effect: DesignerEffect,
): Promise<void> {
  if (effect.type !== "store-project") return;
  await storeProject(effect.project, effect.catalogue);
}

export async function readStorageInfo(): Promise<StorageInfo> {
  if (!("storage" in navigator)) {
    return {
      persisted: null,
      usage: null,
      quota: null,
      status: "unknown",
      error: null,
    };
  }
  try {
    const persisted = navigator.storage.persisted
      ? await navigator.storage.persisted()
      : null;
    const estimate = navigator.storage.estimate
      ? await navigator.storage.estimate()
      : {};
    return {
      persisted,
      usage: estimate.usage ?? null,
      quota: estimate.quota ?? null,
      status: "ready",
      error: null,
    };
  } catch (error) {
    return {
      persisted: null,
      usage: null,
      quota: null,
      status: "error",
      error: storageError(error),
    };
  }
}

export async function requestStoragePersistence(): Promise<StorageInfo> {
  if (
    "storage" in navigator &&
    navigator.storage.persist
  ) {
    await navigator.storage.persist();
  }
  return readStorageInfo();
}

export function exportProjectJson(
  project: LayerProject,
): string {
  return JSON.stringify(projectExportArtifact(project)) + "\n";
}

export function parseProjectJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}
