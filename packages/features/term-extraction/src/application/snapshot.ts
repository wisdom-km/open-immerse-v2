import type { TermsState } from "@oi/contracts";
import { parseJobId } from "@oi/contracts";

import { estimateExtractionQuote } from "../domain/extraction-quote.js";
import {
  applyGlossaryTranslations,
  markGlossaryHits,
  resolveGlossaryConflict,
} from "../domain/term-merge.js";
import { sortDocTerms } from "../domain/term-sort.js";
import { decideTermsState } from "../domain/terms-state.js";
import type { TermUseCaseDeps } from "./use-case-deps.js";
import type { StoredDocumentTerms } from "./ports/term-store.js";
import type { TextLayerDocument } from "./ports/text-layer-source.js";

export async function loadTextLayer(
  deps: TermUseCaseDeps,
  documentId: string,
): Promise<TextLayerDocument | undefined> {
  return deps.textLayer.read(documentId);
}

export function emptyRecord(documentId: string): StoredDocumentTerms {
  return {
    documentId,
    status: "idle",
    jobId: null,
    pagesDone: 0,
    pagesTotal: 0,
    spent: "unknown",
    failureKind: null,
    extractorVersion: null,
    consent: "none",
    terms: [],
    completedPages: [],
  };
}

export async function buildTermsState(
  deps: TermUseCaseDeps,
  documentId: string,
  layer: TextLayerDocument,
): Promise<TermsState> {
  const stored = deps.store.readDocument(documentId) ?? emptyRecord(documentId);
  const config = deps.config.current();
  const glossary = resolveGlossaryConflict(
    deps.store.listDocumentGlossary(documentId),
    deps.store.listLibraryGlossary(),
  );
  const terms = sortDocTerms(
    applyGlossaryTranslations(
      markGlossaryHits(stored.terms, glossary),
      glossary,
    ),
    "first",
  );
  const remaining = remainingPages(layer, stored.completedPages);
  const quote =
    config === undefined
      ? null
      : estimateExtractionQuote({
          vendorId: config.vendorId,
          model: config.model,
          pagesRemaining: remaining.length,
          textChars: remaining.reduce((sum, page) => sum + page.text.length, 0),
          ...(await deps.quotes.current(documentId, config.vendorId)),
        });
  const job = stored.jobId === null ? null : parseJobId(stored.jobId);
  const consentGranted =
    stored.consent !== "none" ||
    (config !== undefined && deps.store.hasAlwaysVendor(config.vendorId));
  return decideTermsState({
    configured: config !== undefined,
    hasTextLayer: layer.pages.some((page) => page.text.trim().length > 0),
    storedStatus: stored.status,
    quote,
    jobId: job !== null && job.ok ? job.value : null,
    pagesDone: stored.pagesDone,
    pagesTotal: stored.pagesTotal || layer.pages.length,
    spent: stored.spent,
    terms,
    failureKind: stored.failureKind,
    extractorVersion: stored.extractorVersion,
    consentGranted,
  });
}

export function remainingPages(
  layer: TextLayerDocument,
  completed: readonly number[],
): TextLayerDocument["pages"] {
  const done = new Set(completed);
  return layer.pages.filter(
    (page) => page.text.trim().length > 0 && !done.has(page.page),
  );
}

export function publishState(
  deps: TermUseCaseDeps,
  documentId: string,
  state: TermsState,
): void {
  deps.events.publish({ documentId, state });
}
