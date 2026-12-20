import type { Result } from "@oi/kernel";

import type { AdoptedPage } from "../../domain/accepted-revision.js";
import {
  documentFailure,
  type DocumentFailure,
} from "../../domain/document-failure.js";
import type { DocumentRepository } from "../ports/document-repository.js";

export type ListAdoptedPagesInput = {
  readonly documentId: string;
};

export type ListAdoptedPages = (
  input: ListAdoptedPagesInput,
) => Result<readonly AdoptedPage[], DocumentFailure>;

export function createListAdoptedPages(
  repository: DocumentRepository,
): ListAdoptedPages {
  return (input) => listAdoptedPages(repository, input);
}

function listAdoptedPages(
  repository: DocumentRepository,
  input: ListAdoptedPagesInput,
): Result<readonly AdoptedPage[], DocumentFailure> {
  if (input.documentId.length === 0) {
    return { ok: false, error: documentFailure("rejected") };
  }
  return repository.listAdoptedPages(input.documentId);
}
