import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import type { MdReadSignal } from "./md-read-signal.js";

export type AssetRegisterInput = {
  readonly root: string;
  readonly realPath: string;
};

/** 把根内图片登记为只读资产。登记会计入内容读取。 */
export type AssetRegistrar = {
  register(
    input: AssetRegisterInput,
    signal: MdReadSignal,
  ): Promise<Result<{ readonly assetId: string }, MdFileFailure>>;
};
