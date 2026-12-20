import type { Result } from "@oi/kernel";

import type { AdoptedPage } from "../../domain/accepted-revision.js";
import type { DocumentFailure } from "../../domain/document-failure.js";

export type DocumentRepository = {
  readAdoptedPage(
    documentId: string,
    page: number,
  ): Result<AdoptedPage | null, DocumentFailure>;
  writeAdoptedPage(page: AdoptedPage): Result<AdoptedPage, DocumentFailure>;
  listAdoptedPages(
    documentId: string,
  ): Result<readonly AdoptedPage[], DocumentFailure>;
};
