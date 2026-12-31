import type { WholePageRecognition } from "@oi/contracts";

import type { PageWorkFacts } from "../domain/ingest-steps.js";
import type { ExtractedPage } from "../application/ports/page-extractor.js";
import type { PageFactsStore } from "../application/ports/page-facts-store.js";

export function createMemoryPageFactsStore(): PageFactsStore {
  const facts = new Map<string, PageWorkFacts>();
  const extracted = new Map<string, ExtractedPage>();
  const recognized = new Map<string, WholePageRecognition>();
  return {
    read(documentId, page) {
      return {
        ok: true,
        value: facts.get(key(documentId, page)) ?? empty(page),
      };
    },
    writeExtracted(documentId, pageExtract) {
      extracted.set(key(documentId, pageExtract.page), pageExtract);
      const current =
        facts.get(key(documentId, pageExtract.page)) ?? empty(pageExtract.page);
      facts.set(key(documentId, pageExtract.page), {
        ...current,
        extracted: true,
        textLayer: pageExtract.textLayer.textLayer,
      });
      return { ok: true, value: undefined };
    },
    readExtracted(documentId, page) {
      return { ok: true, value: extracted.get(key(documentId, page)) ?? null };
    },
    clearExtracted(documentId, page) {
      extracted.delete(key(documentId, page));
      const current = facts.get(key(documentId, page)) ?? empty(page);
      facts.set(key(documentId, page), {
        ...current,
        extracted: false,
      });
      return { ok: true, value: undefined };
    },
    writeRecognition(documentId, recognition) {
      recognized.set(key(documentId, recognition.page), recognition);
      const current =
        facts.get(key(documentId, recognition.page)) ?? empty(recognition.page);
      facts.set(key(documentId, recognition.page), {
        ...current,
        recognized: true,
        recognitionFailed: false,
        recognitionRetryable: false,
      });
      return { ok: true, value: undefined };
    },
    readRecognition(documentId, page) {
      return { ok: true, value: recognized.get(key(documentId, page)) ?? null };
    },
    markRecognitionFailure(documentId, page, retryable) {
      const current = facts.get(key(documentId, page)) ?? empty(page);
      facts.set(key(documentId, page), {
        ...current,
        recognitionFailed: true,
        recognitionRetryable: retryable,
      });
      return { ok: true, value: undefined };
    },
    markAdopted(documentId, page) {
      const current = facts.get(key(documentId, page)) ?? empty(page);
      facts.set(key(documentId, page), {
        ...current,
        adopted: true,
        recognized: true,
      });
      return { ok: true, value: undefined };
    },
    markTranslation(documentId, page, status) {
      const current = facts.get(key(documentId, page)) ?? empty(page);
      facts.set(key(documentId, page), {
        ...current,
        translationComplete: status.complete,
        translationFailed: status.failed,
        translationRetryable: status.retryable,
      });
      return { ok: true, value: undefined };
    },
  };
}

function empty(page: number): PageWorkFacts {
  return {
    page,
    extracted: false,
    textLayer: null,
    recognized: false,
    adopted: false,
    translationComplete: false,
    recognitionFailed: false,
    recognitionRetryable: false,
    translationFailed: false,
    translationRetryable: false,
  };
}

function key(documentId: string, page: number): string {
  return `${documentId}:${String(page)}`;
}
