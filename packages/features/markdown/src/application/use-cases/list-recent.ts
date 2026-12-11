import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import type { RecentItem, RecentStore } from "../ports/recent-store.js";

export type ListRecent = () => Result<readonly RecentItem[], MdFileFailure>;

export function createListRecent(store: RecentStore): ListRecent {
  return () => ({ ok: true, value: store.list() });
}
