import type { PageTextLayerExtract, WholePageRecognition } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { IngestCancel } from "./ingest-cancel.js";
import type { IngestPageImage } from "./page-extractor.js";
import type { IngestPortFailure } from "./ingest-port-failure.js";

export type WholePageRecognizer = {
  recognize(input: {
    readonly documentId: string;
    readonly pageImage: IngestPageImage;
    readonly textLayer: PageTextLayerExtract;
    readonly signal?: IngestCancel;
  }): Promise<Result<WholePageRecognition, IngestPortFailure>>;
};
