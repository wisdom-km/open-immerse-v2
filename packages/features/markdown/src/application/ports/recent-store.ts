import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";

/**
 * found：路径还在。absent：明确不存在（ENOENT）。
 * unreadable：没有权限或打不开。不是丢失。
 */
export type RecentPresence = "found" | "absent" | "unreadable";

/** 端口行。绝对路径只留在 resolve。presence 不带路径。 */
export type RecentRecord = {
  readonly recentId: string;
  readonly fileName: string;
  readonly folderName: string;
  readonly presence: RecentPresence;
};

/** seam 上的最近项。missing 只在 presence 为 absent 时为真。 */
export type RecentItem = {
  readonly recentId: string;
  readonly fileName: string;
  readonly folderName: string;
  readonly missing: boolean;
};

export type RecentRemember = {
  readonly path: string;
  readonly fileName: string;
  readonly folderName: string;
};

/** list 不返回绝对路径。绝对路径只留在 resolve。remove 只删这一行。 */
export type RecentStore = {
  list(): readonly RecentRecord[];
  remember(
    input: RecentRemember,
  ): Result<{ readonly recentId: string }, MdFileFailure>;
  resolve(recentId: string): Result<string, MdFileFailure>;
  remove(recentId: string): Result<void, MdFileFailure>;
};
