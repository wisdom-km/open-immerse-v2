import type { Result } from "@oi/kernel";

import type { AdoptedPage } from "../../domain/accepted-revision.js";
import {
  documentFailure,
  type DocumentFailure,
} from "../../domain/document-failure.js";
import type { DocumentRepository } from "../ports/document-repository.js";

export type GetAdoptedPageInput = {
  readonly documentId: string;
  readonly page: number;
};

export type GetAdoptedPage = (
  input: GetAdoptedPageInput,
) => Result<AdoptedPage, DocumentFailure>;

export function createGetAdoptedPage(
  repository: DocumentRepository,
): GetAdoptedPage {
  return (input) => getAdoptedPage(repository, input);
}

function getAdoptedPage(
  repository: DocumentRepository,
  input: GetAdoptedPageInput,
): Result<AdoptedPage, DocumentFailure> {
  if (input.documentId.length === 0 || input.page < 1) {
    return { ok: false, error: documentFailure("rejected") };
  }
  const found = repository.readAdoptedPage(input.documentId, input.page);
  if (!found.ok) {
    return found;
  }
  if (found.value === null) {
    return { ok: false, error: documentFailure("not_found") };
  }
  return { ok: true, value: found.value };
}
