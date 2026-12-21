import type { PageTextLayerExtract } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { IngestCancel } from "./ingest-cancel.js";
import type { IngestPortFailure } from "./ingest-port-failure.js";

export type IngestPageImage = Readonly<{
  page: number;
  mimeType: "image/png" | "image/jpeg";
  bytes: Uint8Array;
}>;

export type ExtractedPage = Readonly<{
  page: number;
  image: IngestPageImage;
  textLayer: PageTextLayerExtract;
}>;

export type PageExtractor = {
  extract(input: {
    readonly documentId: string;
    readonly page: number;
    readonly signal?: IngestCancel;
  }): Promise<Result<ExtractedPage, IngestPortFailure>>;
};
