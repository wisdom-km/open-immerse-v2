import type { Result } from "@oi/kernel";

import type { AdoptedBlockView } from "./page-adopter.js";
import type { IngestCancel } from "./ingest-cancel.js";
import type { IngestPortFailure } from "./ingest-port-failure.js";

export type PageTranslationStatus = Readonly<{
  complete: boolean;
  failed: boolean;
  retryable: boolean;
}>;

export type TranslationScheduler = {
  status(input: {
    readonly documentId: string;
    readonly revisionId: string;
  }): Result<PageTranslationStatus, IngestPortFailure>;
  translatePage(input: {
    readonly documentId: string;
    readonly revisionId: string;
    readonly page: number;
    readonly blocks: readonly AdoptedBlockView[];
    readonly signal?: IngestCancel;
  }): Promise<Result<PageTranslationStatus, IngestPortFailure>>;
};
