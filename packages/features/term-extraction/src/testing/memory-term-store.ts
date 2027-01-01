import type { GlossaryEntry } from "@oi/contracts";

import { normalizeTermKey } from "../domain/term-normalize.js";
import type {
  StoredDocumentTerms,
  TermStore,
} from "../application/ports/term-store.js";

export function createMemoryTermStore(): TermStore {
  const documents = new Map<string, StoredDocumentTerms>();
  const library = new Map<string, GlossaryEntry>();
  const documentGlossary = new Map<string, Map<string, GlossaryEntry>>();
  const always = new Set<string>();
  return {
    readDocument(documentId) {
      return documents.get(documentId);
    },
    writeDocument(record) {
      documents.set(record.documentId, record);
    },
    listLibraryGlossary() {
      return [...library.values()];
    },
    listDocumentGlossary(documentId) {
      return [...(documentGlossary.get(documentId)?.values() ?? [])];
    },
    readLibraryGlossary(source) {
      return library.get(normalizeTermKey(source));
    },
    readDocumentGlossary(documentId, source) {
      return documentGlossary.get(documentId)?.get(normalizeTermKey(source));
    },
    insertLibraryGlossary(entry) {
      const key = normalizeTermKey(entry.source);
      if (library.has(key)) {
        return false;
      }
      library.set(key, entry);
      return true;
    },
    insertDocumentGlossary(documentId, entry) {
      const bucket =
        documentGlossary.get(documentId) ?? new Map<string, GlossaryEntry>();
      const key = normalizeTermKey(entry.source);
      if (bucket.has(key)) {
        return false;
      }
      bucket.set(key, entry);
      documentGlossary.set(documentId, bucket);
      return true;
    },
    upsertLibraryGlossary(entry) {
      library.set(normalizeTermKey(entry.source), entry);
    },
    upsertDocumentGlossary(documentId, entry) {
      const bucket =
        documentGlossary.get(documentId) ?? new Map<string, GlossaryEntry>();
      bucket.set(normalizeTermKey(entry.source), entry);
      documentGlossary.set(documentId, bucket);
    },
    updateLibraryGlossary(entry) {
      const key = normalizeTermKey(entry.source);
      if (!library.has(key)) {
        return false;
      }
      library.set(key, entry);
      return true;
    },
    updateDocumentGlossary(documentId, entry) {
      const bucket = documentGlossary.get(documentId);
      const key = normalizeTermKey(entry.source);
      if (bucket === undefined || !bucket.has(key)) {
        return false;
      }
      bucket.set(key, entry);
      return true;
    },
    deleteLibraryGlossary(source) {
      return library.delete(normalizeTermKey(source));
    },
    deleteDocumentGlossary(documentId, source) {
      return (
        documentGlossary.get(documentId)?.delete(normalizeTermKey(source)) ===
        true
      );
    },
    hasAlwaysVendor(vendorId) {
      return always.has(vendorId);
    },
    addAlwaysVendor(vendorId) {
      always.add(vendorId);
    },
  };
}
