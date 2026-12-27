import {
  createAdoptPage,
  type AdoptedPage,
  type AdoptPageInput,
  type DocumentFailure,
  type DocumentRepository,
} from "@oi/feature-document";
import {
  applyDocumentMigrations,
  createSqliteDocumentRepository,
} from "@oi/feature-document/adapters";
import type { AppStorage } from "@oi/platform-node";

const DOCUMENT_TABLES = ["doc_adopted_blocks", "doc_adopted_pages"] as const;

type StoreResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: DocumentFailure };

export type AdoptedPageStore = {
  readAdoptedPage(
    documentId: string,
    page: number,
  ): StoreResult<AdoptedPage | null>;
  listAdoptedPages(documentId: string): StoreResult<readonly AdoptedPage[]>;
  writeAdoptedPage(page: AdoptedPage): StoreResult<AdoptedPage>;
  adoptRecognition(input: AdoptPageInput): StoreResult<AdoptedPage>;
};

export function createAdoptedPageStore(storage: AppStorage): AdoptedPageStore {
  ensureDocumentSchema(storage);
  const repository = createSqliteDocumentRepository(storage);
  const adoptPage = createAdoptPage(repository);
  return {
    readAdoptedPage(documentId, page) {
      return repository.readAdoptedPage(documentId, page);
    },
    listAdoptedPages(documentId) {
      return repository.listAdoptedPages(documentId);
    },
    writeAdoptedPage(page) {
      return replaceAdoptedPage(repository, page);
    },
    adoptRecognition(input) {
      return adoptPage(input);
    },
  };
}

function ensureDocumentSchema(storage: AppStorage): void {
  if (documentTablesReady(storage)) {
    return;
  }
  try {
    applyDocumentMigrations(storage);
  } catch (error) {
    if (!documentTablesReady(storage)) {
      throw error;
    }
  }
}

function documentTablesReady(storage: AppStorage): boolean {
  const rows = storage.queryAll(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (?, ?)",
    [...DOCUMENT_TABLES],
  );
  return rows.length === DOCUMENT_TABLES.length;
}

function replaceAdoptedPage(
  repository: DocumentRepository,
  page: AdoptedPage,
): StoreResult<AdoptedPage> {
  return repository.writeAdoptedPage(page);
}
