import type { Result } from "@oi/kernel";

import type { IngestPortFailure } from "./ingest-port-failure.js";

export type RegisteredDocument = Readonly<{
  documentId: string;
  pageCount: number;
  pipelineStarted: boolean;
}>;

export type DocumentRegistry = {
  read(
    documentId: string,
  ): Result<RegisteredDocument | null, IngestPortFailure>;
  register(input: {
    readonly documentId: string;
    readonly pageCount: number;
  }): Result<RegisteredDocument, IngestPortFailure>;
  markPipelineStarted(
    documentId: string,
  ): Result<RegisteredDocument, IngestPortFailure>;
};
