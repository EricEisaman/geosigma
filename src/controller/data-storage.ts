import {
  canonicalJson,
  snapshotMetadataFor,
  type DatasetPreview,
  type LocalDataSummary,
  type SnapshotArtifact,
  type SnapshotMetadata,
} from "../model/dataset";
import type { DatasetExploration } from "../model/dataset-exploration";
import {
  clearDesignerProjects,
  readDesignerStorageSummary,
} from "./designer-storage";

const databaseName = "geosigma-data";
const databaseVersion = 1;
const snapshotStoreName = "snapshots";
const snapshotMetadataStoreName = "snapshot-metadata";
const previewCacheStoreName = "preview-cache";
const previewCacheMetadataStoreName =
  "preview-cache-metadata";

export type PreviewCacheMetadata = {
  readonly id: string;
  readonly catalogEntryId: string;
  readonly cachedAt: string;
  readonly storedBytes: number;
  readonly totalRowCount: number;
  readonly filteredRowCount: number;
};

export type PreviewCacheRecord = {
  readonly id: string;
  readonly catalogEntryId: string;
  readonly cachedAt: string;
  readonly preview: DatasetPreview;
};

export type DataStorageSummary = {
  readonly previewCacheItems: number;
  readonly previewCacheBytes: number;
  readonly snapshotCount: number;
  readonly snapshotBytes: number | null;
};

function storageError(error: unknown): string {
  if (
    error instanceof DOMException &&
    error.name === "QuotaExceededError"
  ) {
    return "IndexedDB quota exceeded. Clear fetched data before pinning again.";
  }
  if (error instanceof Error) return error.message;
  return "IndexedDB data storage failed.";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      databaseName,
      databaseVersion,
    );
    request.onupgradeneeded = () => {
      const database = request.result;
      for (const storeName of [
        snapshotStoreName,
        snapshotMetadataStoreName,
        previewCacheStoreName,
        previewCacheMetadataStoreName,
      ]) {
        if (!database.objectStoreNames.contains(storeName)) {
          database.createObjectStore(storeName, {
            keyPath: "id",
          });
        }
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

export function storedBytesFor(value: unknown): number {
  return new TextEncoder().encode(
    JSON.stringify(value),
  ).length;
}

export function previewCacheId(
  catalogEntryId: string,
  exploration: DatasetExploration,
): string {
  return catalogEntryId + ":" + canonicalJson(exploration);
}

export function sortSnapshotMetadata(
  metadata: readonly SnapshotMetadata[],
): readonly SnapshotMetadata[] {
  return [...metadata].sort((a, b) => {
    const byFetchedAt = b.fetchedAt.localeCompare(
      a.fetchedAt,
    );
    return byFetchedAt !== 0
      ? byFetchedAt
      : a.id.localeCompare(b.id);
  });
}

export function sortPreviewCacheMetadata(
  metadata: readonly PreviewCacheMetadata[],
): readonly PreviewCacheMetadata[] {
  return [...metadata].sort((a, b) => {
    const byCachedAt = b.cachedAt.localeCompare(a.cachedAt);
    return byCachedAt !== 0
      ? byCachedAt
      : a.id.localeCompare(b.id);
  });
}

export function summarizeDataStorage(
  snapshotMetadata: readonly SnapshotMetadata[],
  previewCacheMetadata: readonly PreviewCacheMetadata[],
): DataStorageSummary {
  const snapshotBytes = snapshotMetadata.some(
    (item) => item.storedBytes === null,
  )
    ? null
    : snapshotMetadata.reduce(
        (sum, item) => sum + (item.storedBytes ?? 0),
        0,
      );
  return {
    previewCacheItems: previewCacheMetadata.length,
    previewCacheBytes: previewCacheMetadata.reduce(
      (sum, item) => sum + item.storedBytes,
      0,
    ),
    snapshotCount: snapshotMetadata.length,
    snapshotBytes,
  };
}

export async function storeSnapshot(
  snapshot: SnapshotArtifact,
): Promise<SnapshotMetadata> {
  const metadata = snapshotMetadataFor(
    snapshot,
    storedBytesFor(snapshot),
  );
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [snapshotStoreName, snapshotMetadataStoreName],
      "readwrite",
    );
    transaction.objectStore(snapshotStoreName).put(snapshot);
    transaction
      .objectStore(snapshotMetadataStoreName)
      .put(metadata);
    await transactionDone(transaction);
    return metadata;
  } finally {
    database.close();
  }
}

export async function loadSnapshot(
  snapshotId: string,
): Promise<unknown | null> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      snapshotStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(snapshotStoreName)
      .get(snapshotId);
    const snapshot = await requestDone<unknown>(request);
    await transactionDone(transaction);
    return snapshot ?? null;
  } finally {
    database.close();
  }
}

export async function loadSnapshotMetadata(): Promise<
  readonly SnapshotMetadata[]
> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      snapshotMetadataStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(snapshotMetadataStoreName)
      .getAll();
    const metadata =
      await requestDone<SnapshotMetadata[]>(request);
    await transactionDone(transaction);
    return sortSnapshotMetadata(metadata);
  } finally {
    database.close();
  }
}

export async function deleteSnapshot(
  snapshotId: string,
): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [snapshotStoreName, snapshotMetadataStoreName],
      "readwrite",
    );
    transaction
      .objectStore(snapshotStoreName)
      .delete(snapshotId);
    transaction
      .objectStore(snapshotMetadataStoreName)
      .delete(snapshotId);
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function clearFetchedData(): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [snapshotStoreName, snapshotMetadataStoreName],
      "readwrite",
    );
    transaction.objectStore(snapshotStoreName).clear();
    transaction
      .objectStore(snapshotMetadataStoreName)
      .clear();
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function storePreviewCache(
  preview: DatasetPreview,
  cachedAt: string,
): Promise<PreviewCacheMetadata> {
  const record: PreviewCacheRecord = {
    id: previewCacheId(
      preview.catalogEntryId,
      preview.exploration,
    ),
    catalogEntryId: preview.catalogEntryId,
    cachedAt,
    preview,
  };
  const metadata: PreviewCacheMetadata = {
    id: record.id,
    catalogEntryId: record.catalogEntryId,
    cachedAt,
    storedBytes: storedBytesFor(record),
    totalRowCount: preview.totalRowCount,
    filteredRowCount: preview.filteredRowCount,
  };
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [previewCacheStoreName, previewCacheMetadataStoreName],
      "readwrite",
    );
    transaction.objectStore(previewCacheStoreName).put(record);
    transaction
      .objectStore(previewCacheMetadataStoreName)
      .put(metadata);
    await transactionDone(transaction);
    return metadata;
  } finally {
    database.close();
  }
}

export async function loadPreviewCache(
  cacheId: string,
): Promise<unknown | null> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      previewCacheStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(previewCacheStoreName)
      .get(cacheId);
    const record = await requestDone<unknown>(request);
    await transactionDone(transaction);
    return record ?? null;
  } finally {
    database.close();
  }
}

export async function loadPreviewCacheMetadata(): Promise<
  readonly PreviewCacheMetadata[]
> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      previewCacheMetadataStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(previewCacheMetadataStoreName)
      .getAll();
    const metadata =
      await requestDone<PreviewCacheMetadata[]>(request);
    await transactionDone(transaction);
    return sortPreviewCacheMetadata(metadata);
  } finally {
    database.close();
  }
}

export async function clearPreviewCache(): Promise<void> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [previewCacheStoreName, previewCacheMetadataStoreName],
      "readwrite",
    );
    transaction.objectStore(previewCacheStoreName).clear();
    transaction
      .objectStore(previewCacheMetadataStoreName)
      .clear();
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function readDataStorageSummary(): Promise<DataStorageSummary> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(
      [
        snapshotMetadataStoreName,
        previewCacheMetadataStoreName,
      ],
      "readonly",
    );
    const snapshotRequest = transaction
      .objectStore(snapshotMetadataStoreName)
      .getAll();
    const previewRequest = transaction
      .objectStore(previewCacheMetadataStoreName)
      .getAll();
    const [snapshotMetadata, previewCacheMetadata] =
      await Promise.all([
        requestDone<SnapshotMetadata[]>(snapshotRequest),
        requestDone<PreviewCacheMetadata[]>(previewRequest),
      ]);
    await transactionDone(transaction);
    return summarizeDataStorage(
      snapshotMetadata,
      previewCacheMetadata,
    );
  } finally {
    database.close();
  }
}

export async function readLocalDataSummary(
  designerDraftCount: number,
): Promise<LocalDataSummary> {
  if (
    !Number.isInteger(designerDraftCount) ||
    designerDraftCount < 0
  ) {
    throw new Error(
      "designerDraftCount must be a non-negative integer",
    );
  }
  const [data, designer] = await Promise.all([
    readDataStorageSummary(),
    readDesignerStorageSummary(),
  ]);
  return {
    previewCacheItems: data.previewCacheItems,
    previewCacheBytes: data.previewCacheBytes,
    snapshotCount: data.snapshotCount,
    snapshotBytes: data.snapshotBytes,
    designerProjectCount: designer.projectCount,
    designerDraftCount,
    catalogueMetadataCount:
      designer.catalogueMetadataCount,
    designerBytes: designer.designerBytes,
  };
}

export async function clearAllLocalDataStorage(): Promise<void> {
  const database = await openDatabase();
  try {
    const stores = [
      snapshotStoreName,
      snapshotMetadataStoreName,
      previewCacheStoreName,
      previewCacheMetadataStoreName,
    ];
    const transaction = database.transaction(stores, "readwrite");
    for (const storeName of stores) {
      transaction.objectStore(storeName).clear();
    }
    await transactionDone(transaction);
  } finally {
    database.close();
  }
  await clearDesignerProjects();
}
