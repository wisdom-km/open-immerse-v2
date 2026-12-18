import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import type { RecentStore } from "../ports/recent-store.js";

export type RemoveRecent = (
  recentId: string,
) => Result<void, MdFileFailure>;

export function createRemoveRecent(store: RecentStore): RemoveRecent {
  return (recentId) => store.remove(recentId);
}
