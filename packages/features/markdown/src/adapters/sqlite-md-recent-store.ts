import { randomBytes } from "node:crypto";

import type { AppStorage } from "@oi/platform-node";

import { mdFileFailure } from "../domain/md-file-failure.js";
import type {
  RecentRecord,
  RecentRemember,
  RecentStore,
} from "../application/ports/recent-store.js";
import { filePresence } from "./recent-file-presence.js";

const LIST_SQL =
  "SELECT recent_id, file_name, folder_name, path FROM md_recent ORDER BY remembered_at DESC, recent_id ASC";

const DELETE_SQL = "DELETE FROM md_recent WHERE recent_id = ?";

const FIND_PATH_SQL = "SELECT recent_id FROM md_recent WHERE path = ?";

const FIND_ID_SQL = "SELECT path FROM md_recent WHERE recent_id = ?";

const INSERT_SQL =
  "INSERT INTO md_recent (recent_id, path, file_name, folder_name, remembered_at) VALUES (?, ?, ?, ?, ?)";

const UPDATE_SQL =
  "UPDATE md_recent SET file_name = ?, folder_name = ?, remembered_at = ? WHERE recent_id = ?";

export function createSqliteMdRecentStore(storage: AppStorage): RecentStore {
  const order = { next: 1 };
  return {
    list() {
      return listRecent(storage);
    },
    remember(input) {
      return remember(storage, order, input);
    },
    resolve(recentId) {
      return resolve(storage, recentId);
    },
    remove(recentId) {
      return remove(storage, recentId);
    },
  };
}

function listRecent(storage: AppStorage): readonly RecentRecord[] {
  try {
    const items: RecentRecord[] = [];
    for (const row of storage.queryAll(LIST_SQL)) {
      const item = itemFrom(row);
      if (item !== undefined) {
        items.push(item);
      }
    }
    return items;
  } catch {
    return [];
  }
}

function remember(
  storage: AppStorage,
  order: { next: number },
  input: RecentRemember,
): ReturnType<RecentStore["remember"]> {
  try {
    const recentId = storage.transaction(() =>
      writeRecent(storage, order, input),
    );
    return { ok: true, value: { recentId } };
  } catch {
    return { ok: false, error: mdFileFailure("permission_denied") };
  }
}

function writeRecent(
  storage: AppStorage,
  order: { next: number },
  input: RecentRemember,
): string {
  const existing = storage.query(FIND_PATH_SQL, [input.path]);
  const current = text(existing?.recent_id);
  const stamp = nextStamp(order);
  if (current !== undefined) {
    storage.execute(UPDATE_SQL, [
      input.fileName,
      input.folderName,
      stamp,
      current,
    ]);
    return current;
  }
  const recentId = newRecentId();
  storage.execute(INSERT_SQL, [
    recentId,
    input.path,
    input.fileName,
    input.folderName,
    stamp,
  ]);
  return recentId;
}

function remove(
  storage: AppStorage,
  recentId: string,
): ReturnType<RecentStore["remove"]> {
  try {
    const row = storage.query(FIND_ID_SQL, [recentId]);
    if (text(row?.path) === undefined) {
      return { ok: false, error: mdFileFailure("not_found") };
    }
    storage.execute(DELETE_SQL, [recentId]);
    return { ok: true, value: undefined };
  } catch {
    return { ok: false, error: mdFileFailure("permission_denied") };
  }
}

function resolve(
  storage: AppStorage,
  recentId: string,
): ReturnType<RecentStore["resolve"]> {
  try {
    const row = storage.query(FIND_ID_SQL, [recentId]);
    const stored = text(row?.path);
    if (stored === undefined) {
      return { ok: false, error: mdFileFailure("not_found") };
    }
    return { ok: true, value: stored };
  } catch {
    return { ok: false, error: mdFileFailure("not_found") };
  }
}

function itemFrom(row: Record<string, unknown>): RecentRecord | undefined {
  const recentId = text(row.recent_id);
  const fileName = text(row.file_name);
  const folderName = text(row.folder_name);
  const storedPath = text(row.path);
  if (
    recentId === undefined ||
    fileName === undefined ||
    folderName === undefined ||
    storedPath === undefined
  ) {
    return undefined;
  }
  return {
    recentId,
    fileName,
    folderName,
    presence: filePresence(storedPath),
  };
}

function nextStamp(order: { next: number }): string {
  const value = order.next;
  order.next += 1;
  const clock = String(Date.now()).padStart(16, "0");
  return `${clock}-${String(value).padStart(6, "0")}`;
}

function newRecentId(): string {
  return `r${randomBytes(16).toString("hex")}`;
}

function text(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) {
    return undefined;
  }
  return value;
}
