import type { Result } from "@oi/kernel";

import type { PageWorkFacts } from "../../domain/ingest-steps.js";
import type { ExtractedPage } from "./page-extractor.js";
import type { IngestPortFailure } from "./ingest-port-failure.js";
import type { WholePageRecognition } from "@oi/contracts";

export type PageFactsStore = {
  read(
    documentId: string,
    page: number,
  ): Result<PageWorkFacts, IngestPortFailure>;
  writeExtracted(
    documentId: string,
    extracted: ExtractedPage,
  ): Result<void, IngestPortFailure>;
  readExtracted(
    documentId: string,
    page: number,
  ): Result<ExtractedPage | null, IngestPortFailure>;
  clearExtracted(
    documentId: string,
    page: number,
  ): Result<void, IngestPortFailure>;
  writeRecognition(
    documentId: string,
    recognition: WholePageRecognition,
  ): Result<void, IngestPortFailure>;
  readRecognition(
    documentId: string,
    page: number,
  ): Result<WholePageRecognition | null, IngestPortFailure>;
  markRecognitionFailure(
    documentId: string,
    page: number,
    retryable: boolean,
  ): Result<void, IngestPortFailure>;
  markAdopted(
    documentId: string,
    page: number,
  ): Result<void, IngestPortFailure>;
  markTranslation(
    documentId: string,
    page: number,
    status: {
      readonly complete: boolean;
      readonly failed: boolean;
      readonly retryable: boolean;
    },
  ): Result<void, IngestPortFailure>;
};
