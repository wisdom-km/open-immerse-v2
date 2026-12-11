import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";

export type RecentItem = {
  readonly recentId: string;
  readonly fileName: string;
  readonly folderName: string;
};

export type RecentRemember = {
  readonly path: string;
  readonly fileName: string;
  readonly folderName: string;
};

/** list 只有文件名、文件夹名和 recentId。绝对路径只留在 resolve。 */
export type RecentStore = {
  list(): readonly RecentItem[];
  remember(
    input: RecentRemember,
  ): Result<{ readonly recentId: string }, MdFileFailure>;
  resolve(recentId: string): Result<string, MdFileFailure>;
};
