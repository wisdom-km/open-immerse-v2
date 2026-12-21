import type { TermsState } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { quoteBlocksExtraction } from "../domain/extraction-quote.js";
import { EXTRACTOR_VERSION } from "../domain/versions.js";
import { extractPage } from "./extract-page.js";
import type { TermUseCaseError } from "./errors.js";
import { checkEgressOrRefuse } from "./guards.js";
import {
  buildTermsState,
  emptyRecord,
  publishState,
  remainingPages,
} from "./snapshot.js";
import type { TermExtractionCancel } from "./ports/term-extraction-provider.js";
import type { TermExtractionConfig } from "./ports/term-config.js";
import type { StoredDocumentTerms } from "./ports/term-store.js";
import type { TextLayerDocument } from "./ports/text-layer-source.js";
import type { TermUseCaseDeps } from "./use-case-deps.js";

export async function runExtraction(
  deps: TermUseCaseDeps,
  documentId: string,
  layer: TextLayerDocument,
  config: TermExtractionConfig,
  signal?: TermExtractionCancel,
): Promise<Result<TermsState, TermUseCaseError>> {
  const blocked = await refuseIfBlocked(deps, documentId, layer, config);
  if (blocked !== undefined) {
    return blocked;
  }
  const current =
    deps.store.readDocument(documentId) ?? emptyRecord(documentId);
  const jobId = current.jobId ?? deps.jobs.next(documentId);
  let record: StoredDocumentTerms = {
    ...current,
    status: "extracting",
    jobId,
    pagesTotal: layer.pages.length,
    pagesDone: current.completedPages.length,
    failureKind: null,
  };
  deps.store.writeDocument(record);
  publishState(
    deps,
    documentId,
    await buildTermsState(deps, documentId, layer),
  );

  for (const page of remainingPages(layer, record.completedPages)) {
    const pageResult = await extractPage(
      deps,
      documentId,
      config,
      jobId,
      page,
      record,
      signal,
    );
    if (!pageResult.ok) {
      publishState(
        deps,
        documentId,
        await buildTermsState(deps, documentId, layer),
      );
      return pageResult;
    }
    record = pageResult.value;
    publishState(
      deps,
      documentId,
      await buildTermsState(deps, documentId, layer),
    );
    if (record.status !== "extracting") {
      return {
        ok: true,
        value: await buildTermsState(deps, documentId, layer),
      };
    }
  }

  record = {
    ...record,
    status: "ready",
    extractorVersion: EXTRACTOR_VERSION,
    jobId: null,
    pagesDone: layer.pages.length,
  };
  deps.store.writeDocument(record);
  const state = await buildTermsState(deps, documentId, layer);
  publishState(deps, documentId, state);
  return { ok: true, value: state };
}

async function refuseIfBlocked(
  deps: TermUseCaseDeps,
  documentId: string,
  layer: TextLayerDocument,
  config: TermExtractionConfig,
): Promise<Result<TermsState, TermUseCaseError> | undefined> {
  const egress = await checkEgressOrRefuse(deps, config);
  if (!egress.ok) {
    return egress;
  }
  const state = await buildTermsState(deps, documentId, layer);
  if (state.status === "blocked_budget" && quoteBlocksExtraction(state.quote)) {
    return { ok: false, error: { code: "budget_exhausted" } };
  }
  return undefined;
}
