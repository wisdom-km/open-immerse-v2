import type { Result } from "@oi/kernel";

import type { PageImage } from "../../domain/page-image.js";
import type { ParsingFailure } from "../../domain/parsing-failure.js";
import type { ParseCancel } from "./parse-cancel.js";

export type MultimodalRecognizeRequest = Readonly<{
  pageImage: PageImage;
}>;

export interface MultimodalProvider {
  recognize(
    request: MultimodalRecognizeRequest,
    signal?: ParseCancel,
  ): Promise<Result<unknown, ParsingFailure>>;
}
