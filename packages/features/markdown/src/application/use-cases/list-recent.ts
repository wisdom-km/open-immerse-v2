import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import type {
  RecentItem,
  RecentRecord,
  RecentStore,
} from "../ports/recent-store.js";

export type ListRecent = () => Result<readonly RecentItem[], MdFileFailure>;

export function createListRecent(store: RecentStore): ListRecent {
  return () => ({ ok: true, value: store.list().map(toRecentItem) });
}

/** 只有明确不存在才标丢失。没有权限或打不开仍是 false。 */
function toRecentItem(record: RecentRecord): RecentItem {
  return {
    recentId: record.recentId,
    fileName: record.fileName,
    folderName: record.folderName,
    missing: record.presence === "absent",
  };
}
