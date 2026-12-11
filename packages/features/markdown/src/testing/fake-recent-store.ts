import type { Result } from "@oi/kernel";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../domain/md-file-failure.js";
import type {
  RecentItem,
  RecentRemember,
  RecentStore,
} from "../application/ports/recent-store.js";

type StoredRecent = RecentRemember & { readonly recentId: string };

export function createFakeRecentStore(): RecentStore & {
  readonly seed: (item: StoredRecent) => void;
} {
  const records: StoredRecent[] = [];
  return {
    list() {
      return records.map((item) => ({
        recentId: item.recentId,
        fileName: item.fileName,
        folderName: item.folderName,
      }));
    },
    remember(input) {
      return remember(records, input);
    },
    resolve(recentId) {
      return resolve(records, recentId);
    },
    seed(item) {
      records.push(item);
    },
  };
}

function remember(
  records: StoredRecent[],
  input: RecentRemember,
): Result<{ readonly recentId: string }, MdFileFailure> {
  const recentId = `recent-${String(records.length + 1)}`;
  records.push({ ...input, recentId });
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

export type { RecentItem };
