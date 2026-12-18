import type { Result } from "@oi/kernel";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../domain/md-file-failure.js";
import type {
  RecentPresence,
  RecentRecord,
  RecentRemember,
  RecentStore,
} from "../application/ports/recent-store.js";

type StoredRecent = RecentRemember & {
  recentId: string;
  presence: RecentPresence;
};

type SeedRecent = RecentRemember & {
  readonly recentId: string;
  readonly presence?: RecentPresence;
};

export function createFakeRecentStore(): RecentStore & {
  readonly seed: (item: SeedRecent) => void;
  readonly setPresence: (recentId: string, presence: RecentPresence) => void;
} {
  const records: StoredRecent[] = [];
  return {
    list() {
      return records.map(toRecord);
    },
    remember(input) {
      return remember(records, input);
    },
    resolve(recentId) {
      return resolve(records, recentId);
    },
    remove(recentId) {
      return remove(records, recentId);
    },
    seed(item) {
      records.push({ ...item, presence: item.presence ?? "found" });
    },
    setPresence(recentId, presence) {
      const found = records.find((item) => item.recentId === recentId);
      if (found !== undefined) {
        found.presence = presence;
      }
    },
  };
}

function toRecord(item: StoredRecent): RecentRecord {
  return {
    recentId: item.recentId,
    fileName: item.fileName,
    folderName: item.folderName,
    presence: item.presence,
  };
}

function remember(
  records: StoredRecent[],
  input: RecentRemember,
): Result<{ readonly recentId: string }, MdFileFailure> {
  const recentId = `recent-${String(records.length + 1)}`;
  records.push({ ...input, recentId, presence: "found" });
  return { ok: true, value: { recentId } };
}

function resolve(
  records: readonly StoredRecent[],
  recentId: string,
): Result<string, MdFileFailure> {
  const found = records.find((item) => item.recentId === recentId);
  if (found === undefined) {
    return { ok: false, error: mdFileFailure("not_found") };
  }
  return { ok: true, value: found.path };
}

function remove(
  records: StoredRecent[],
  recentId: string,
): Result<void, MdFileFailure> {
  const index = records.findIndex((item) => item.recentId === recentId);
  if (index === -1) {
    return { ok: false, error: mdFileFailure("not_found") };
  }
  records.splice(index, 1);
  return { ok: true, value: undefined };
}

export type { RecentRecord };
