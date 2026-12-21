import type { Result } from "@oi/kernel";

import type { PageImage } from "../../domain/page-image.js";
import type { ParsingFailure } from "../../domain/parsing-failure.js";
import type { ParseCancel } from "./parse-cancel.js";

export type MultimodalRecognizeRequest = Readonly<{
  pageImage: PageImage;
  /**
   * 单篇文档预算上限。有值时整页识别预留计入该文档窗口；
   * 省略或 `null` 时不按单篇窗口记账。可选，未传时行为与原先一致。
   */
  documentId?: string | null;
}>;

export interface MultimodalProvider {
  recognize(
    request: MultimodalRecognizeRequest,
    signal?: ParseCancel,
  ): Promise<Result<unknown, ParsingFailure>>;
}
