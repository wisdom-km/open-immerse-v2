import type { Result } from "@oi/kernel";

import type { AdoptedPage } from "../domain/accepted-revision.js";
import {
  documentFailure,
  type DocumentFailure,
} from "../domain/document-failure.js";
import type { DocumentRepository } from "../application/ports/document-repository.js";

export function createFakeDocumentRepository(): DocumentRepository {
  const pages = new Map<string, AdoptedPage>();
  return {
    readAdoptedPage(documentId, page) {
      return { ok: true, value: pages.get(pageKey(documentId, page)) ?? null };
    },
    writeAdoptedPage(record) {
      pages.set(pageKey(record.documentId, record.page), record);
      return { ok: true, value: record };
    },
    listAdoptedPages(documentId) {
      return { ok: true, value: listed(pages, documentId) };
    },
  };
}

export function createFailingDocumentRepository(): DocumentRepository {
  const failure: Result<never, DocumentFailure> = {
    ok: false,
    error: documentFailure("rejected"),
  };
  return {
    readAdoptedPage() {
      return failure;
    },
    writeAdoptedPage() {
      return failure;
    },
    listAdoptedPages() {
      return failure;
    },
  };
}

function listed(
  pages: Map<string, AdoptedPage>,
  documentId: string,
): AdoptedPage[] {
  return [...pages.values()]
    .filter((page) => page.documentId === documentId)
    .sort((left, right) => left.page - right.page);
}

function pageKey(documentId: string, page: number): string {
  return `${documentId}\u0000${String(page)}`;
}
