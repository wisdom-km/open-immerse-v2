import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import type { MdReadSignal } from "./md-read-signal.js";

export type MdFileSnapshot = {
  readonly fileId: string;
  readonly root: string;
  readonly text: string;
  readonly byteLength: number;
};

export type MdImageLocation = {
  readonly realPath: string;
};

/** 读文本与解析图片真实路径。图片越界时用例不调用读取内容。 */
export type MdFileReader = {
  readText(
    path: string,
    signal: MdReadSignal,
  ): Promise<Result<MdFileSnapshot, MdFileFailure>>;
  resolveImage(
    root: string,
    relativePath: string,
    signal: MdReadSignal,
  ): Promise<Result<MdImageLocation, MdFileFailure>>;
};
