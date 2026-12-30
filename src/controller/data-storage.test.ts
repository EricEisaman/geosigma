import { describe, expect, it } from "vitest";
import type { SnapshotMetadata } from "../model/dataset";
import {
  previewCacheId,
  sortPreviewCacheMetadata,
  sortSnapshotMetadata,
  storedBytesFor,
  summarizeDataStorage,
  type PreviewCacheMetadata,
} from "./data-storage";

function snapshotMetadata(
  id: string,
  fetchedAt: string,
  storedBytes: number | null,
): SnapshotMetadata {
  return {
    id,
    fetchedAt,
    storedBytes,
  } as unknown as SnapshotMetadata;
}

function previewMetadata(
  id: string,
  cachedAt: string,
  storedBytes: number,
): PreviewCacheMetadata {
  return {
    id,
    catalogEntryId: "global-power-plants",
    cachedAt,
    storedBytes,
    totalRowCount: 33643,
    filteredRowCount: 33643,
  };
}

describe("data storage helpers", () => {
  it("measures stored bytes as UTF-8 JSON", () => {
    expect(storedBytesFor({ a: "é" })).toBe(10);
  });

  it("builds stable preview cache ids", () => {
    const first = previewCacheId("entry-1", {
      filters: [],
      facetFields: ["country"],
      sort: null,
      pageCursor: null,
    });
    const second = previewCacheId("entry-1", {
      pageCursor: null,
      sort: null,
      facetFields: ["country"],
      filters: [],
    });
    const paged = previewCacheId("entry-1", {
      filters: [],
      facetFields: ["country"],
      sort: null,
      pageCursor: "cursor-2",
    });
    expect(second).toBe(first);
    expect(paged).not.toBe(first);
  });

  it("sorts metadata newest first with id tie break", () => {
    expect(
      sortSnapshotMetadata([
        snapshotMetadata(
          "b",
          "2026-12-30T18:00:00Z",
          20,
        ),
        snapshotMetadata(
          "old",
          "2026-12-29T18:00:00Z",
          10,
        ),
        snapshotMetadata(
          "a",
          "2026-12-30T18:00:00Z",
          30,
        ),
      ]).map((item) => item.id),
    ).toEqual(["a", "b", "old"]);
    expect(
      sortPreviewCacheMetadata([
        previewMetadata(
          "b",
          "2026-12-30T18:00:00Z",
          20,
        ),
        previewMetadata(
          "a",
          "2026-12-30T18:00:00Z",
          30,
        ),
      ]).map((item) => item.id),
    ).toEqual(["a", "b"]);
  });

  it("summarizes counts and known bytes", () => {
    expect(
      summarizeDataStorage(
        [
          snapshotMetadata(
            "one",
            "2026-12-30T18:00:00Z",
            100,
          ),
          snapshotMetadata(
            "two",
            "2026-12-30T19:00:00Z",
            250,
          ),
        ],
        [
          previewMetadata(
            "preview",
            "2026-12-30T18:00:00Z",
            40,
          ),
        ],
      ),
    ).toEqual({
      previewCacheItems: 1,
      previewCacheBytes: 40,
      snapshotCount: 2,
      snapshotBytes: 350,
    });
  });

  it("keeps Snapshot bytes unknown when any size is unknown", () => {
    expect(
      summarizeDataStorage(
        [
          snapshotMetadata(
            "one",
            "2026-12-30T18:00:00Z",
            null,
          ),
        ],
        [],
      ),
    ).toEqual({
      previewCacheItems: 0,
      previewCacheBytes: 0,
      snapshotCount: 1,
      snapshotBytes: null,
    });
  });
});
