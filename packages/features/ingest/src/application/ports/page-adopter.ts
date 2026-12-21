import type {
  PageTextLayerExtract,
  WholePageBlockKind,
  WholePageRecognition,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { IngestPortFailure } from "./ingest-port-failure.js";

export type AdoptedBlockView = Readonly<{
  blockId: string;
  kind: WholePageBlockKind;
  text: string | null;
  latex: string | null;
}>;

export type AdoptedPageView = Readonly<{
  documentId: string;
  page: number;
  revisionId: string;
  blocks: readonly AdoptedBlockView[];
}>;

export type PageAdopter = {
  readAdopted(
    documentId: string,
    page: number,
  ): Result<AdoptedPageView | null, IngestPortFailure>;
  listAdopted(
    documentId: string,
  ): Result<readonly AdoptedPageView[], IngestPortFailure>;
  adoptRecognition(input: {
    readonly documentId: string;
    readonly recognition: WholePageRecognition;
    readonly textLayer: PageTextLayerExtract;
  }): Result<AdoptedPageView, IngestPortFailure>;
  adoptTextLayer(input: {
    readonly documentId: string;
    readonly textLayer: PageTextLayerExtract;
  }): Result<AdoptedPageView, IngestPortFailure>;
};
