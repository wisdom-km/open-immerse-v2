import type {
  AdoptedPageView,
  DocumentRegistry,
  ExtractedPage,
  IngestEvents,
  PageAdopter,
  PageExtractor,
  PageFactsStore,
  PageTranslationStatus,
  PageWorkFacts,
  RegisteredDocument,
  RouteReader,
  TranslationScheduler,
  WholePageRecognition,
  WholePageRecognizer,
} from "./ingest-local-types.js";

type PortFailure = {
  readonly code:
    | "cancelled"
    | "rejected"
    | "not_found"
    | "provider_failed"
    | "budget_exhausted"
    | "consent_required"
    | "egress_refused"
    | "provider_not_configured";
  readonly retryable: boolean;
};

const rejected: PortFailure = { code: "rejected", retryable: false };
const notFound: PortFailure = { code: "not_found", retryable: false };

export function createDesktopDocumentRegistry(): DocumentRegistry {
  const rows = new Map<string, RegisteredDocument>();
  return {
    read(documentId) {
      return { ok: true, value: rows.get(documentId) ?? null };
    },
    register(input) {
      if (input.documentId.length === 0 || input.pageCount < 1) {
        return { ok: false, error: rejected };
      }
      const existing = rows.get(input.documentId);
      if (existing !== undefined) {
        return { ok: true, value: existing };
      }
      const created = {
        documentId: input.documentId,
        pageCount: input.pageCount,
        pipelineStarted: false,
      };
      rows.set(input.documentId, created);
      return { ok: true, value: created };
    },
    markPipelineStarted(documentId) {
      const existing = rows.get(documentId);
      if (existing === undefined) {
        return { ok: false, error: notFound };
      }
      const next = { ...existing, pipelineStarted: true };
      rows.set(documentId, next);
      return { ok: true, value: next };
    },
  };
}

export function createDesktopPageFactsStore(): PageFactsStore {
  const facts = new Map<string, PageWorkFacts>();
  const extracted = new Map<string, ExtractedPage>();
  const recognized = new Map<string, WholePageRecognition>();
  return {
    read(documentId, page) {
      return {
        ok: true,
        value: facts.get(pageKey(documentId, page)) ?? emptyFacts(page),
      };
    },
    writeExtracted(documentId, pageExtract) {
      extracted.set(pageKey(documentId, pageExtract.page), pageExtract);
      const current =
        facts.get(pageKey(documentId, pageExtract.page)) ??
        emptyFacts(pageExtract.page);
      facts.set(pageKey(documentId, pageExtract.page), {
        ...current,
        extracted: true,
        textLayer: pageExtract.textLayer.textLayer,
      });
      return { ok: true, value: undefined };
    },
    readExtracted(documentId, page) {
      return {
        ok: true,
        value: extracted.get(pageKey(documentId, page)) ?? null,
      };
    },
    clearExtracted(documentId, page) {
      extracted.delete(pageKey(documentId, page));
      const current = facts.get(pageKey(documentId, page)) ?? emptyFacts(page);
      facts.set(pageKey(documentId, page), {
        ...current,
        extracted: false,
      });
      return { ok: true, value: undefined };
    },
    writeRecognition(documentId, recognition) {
      recognized.set(pageKey(documentId, recognition.page), recognition);
      const current =
        facts.get(pageKey(documentId, recognition.page)) ??
        emptyFacts(recognition.page);
      facts.set(pageKey(documentId, recognition.page), {
        ...current,
        recognized: true,
        recognitionFailed: false,
        recognitionRetryable: false,
      });
      return { ok: true, value: undefined };
    },
    readRecognition(documentId, page) {
      return {
        ok: true,
        value: recognized.get(pageKey(documentId, page)) ?? null,
      };
    },
    markRecognitionFailure(documentId, page, retryable) {
      const current = facts.get(pageKey(documentId, page)) ?? emptyFacts(page);
      facts.set(pageKey(documentId, page), {
        ...current,
        recognitionFailed: true,
        recognitionRetryable: retryable,
      });
      return { ok: true, value: undefined };
    },
    markAdopted(documentId, page) {
      const current = facts.get(pageKey(documentId, page)) ?? emptyFacts(page);
      facts.set(pageKey(documentId, page), {
        ...current,
        adopted: true,
        recognized: true,
      });
      return { ok: true, value: undefined };
    },
    markTranslation(documentId, page, status) {
      const current = facts.get(pageKey(documentId, page)) ?? emptyFacts(page);
      facts.set(pageKey(documentId, page), {
        ...current,
        translationComplete: status.complete,
        translationFailed: status.failed,
        translationRetryable: status.retryable,
      });
      return { ok: true, value: undefined };
    },
  };
}

export function createDesktopPageAdopter(): PageAdopter {
  const pages = new Map<string, AdoptedPageView>();
  return {
    readAdopted(documentId, page) {
      return { ok: true, value: pages.get(pageKey(documentId, page)) ?? null };
    },
    listAdopted(documentId) {
      return {
        ok: true,
        value: [...pages.values()]
          .filter((row) => row.documentId === documentId)
          .sort((left, right) => left.page - right.page),
      };
    },
    adoptRecognition(input) {
      const adopted = fromRecognition(input.documentId, input.recognition);
      pages.set(pageKey(input.documentId, adopted.page), adopted);
      return { ok: true, value: adopted };
    },
    adoptTextLayer(input) {
      const adopted = fromTextLayer(input.documentId, input.textLayer);
      pages.set(pageKey(input.documentId, adopted.page), adopted);
      return { ok: true, value: adopted };
    },
  };
}

export function createDesktopIngestEvents(): IngestEvents {
  return {
    emit() {
      return undefined;
    },
  };
}

export function createDefaultRouteReader(): RouteReader {
  return {
    current() {
      return {
        ok: true,
        value: {
          schemaVersion: 1,
          presetId: "multimodal-only",
          layout: null,
          recognition: ["multimodal", "arxiv"],
          judgment: ["program-check", "source-check"],
          fallback: "crop-then-placeholder",
        },
      };
    },
  };
}

export function createUnavailableExtractor(): PageExtractor {
  return {
    extract() {
      return Promise.resolve({ ok: false, error: rejected });
    },
  };
}

export function createUnavailableRecognizer(): WholePageRecognizer {
  return {
    recognize() {
      return Promise.resolve({ ok: false, error: rejected });
    },
  };
}

export function createUnavailableTranslator(): TranslationScheduler {
  const idle: PageTranslationStatus = {
    complete: false,
    failed: true,
    retryable: false,
  };
  return {
    status() {
      return { ok: true, value: idle };
    },
    translatePage() {
      return Promise.resolve({ ok: false, error: rejected });
    },
  };
}

function fromRecognition(
  documentId: string,
  recognition: WholePageRecognition,
): AdoptedPageView {
  return {
    documentId,
    page: recognition.page,
    revisionId: `rev-${documentId}-${String(recognition.page)}`,
    blocks: recognition.blocks.map((block) => ({
      blockId: block.blockId,
      kind: block.kind,
      text: block.text,
      latex: block.latex,
    })),
  };
}

function fromTextLayer(
  documentId: string,
  textLayer: Parameters<PageAdopter["adoptTextLayer"]>[0]["textLayer"],
): AdoptedPageView {
  return {
    documentId,
    page: textLayer.page,
    revisionId: `rev-${documentId}-${String(textLayer.page)}`,
    blocks: textLayer.glyphs.map((glyph, index) => ({
      blockId: `t${String(textLayer.page)}-${String(index)}`,
      kind: "paragraph" as const,
      text: glyph.text,
      latex: null,
    })),
  };
}

function emptyFacts(page: number): PageWorkFacts {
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

function pageKey(documentId: string, page: number): string {
  return `${documentId}:${String(page)}`;
}
