import type { TermsState } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { TermConsentDecision } from "../ports/term-egress-consent.js";
import type { TermExtractionCancel } from "../ports/term-extraction-provider.js";
import type { TermUseCaseError } from "../errors.js";
import { requireConfigured } from "../guards.js";
import { runExtraction } from "../run-extraction.js";
import {
  buildTermsState,
  emptyRecord,
  loadTextLayer,
  publishState,
} from "../snapshot.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type AnswerExtractionConsent = (
  documentId: string,
  decision: TermConsentDecision,
  signal?: TermExtractionCancel,
) => Promise<Result<TermsState, TermUseCaseError>>;

export function createAnswerExtractionConsent(
  deps: TermUseCaseDeps,
): AnswerExtractionConsent {
  return async (documentId, decision, signal) => {
    const layer = await loadTextLayer(deps, documentId);
    if (layer === undefined) {
      return { ok: false, error: { code: "not_found" } };
    }
    if (decision === "cancel") {
      return decline(deps, documentId, layer);
    }
    const configured = requireConfigured(deps);
    if (!configured.ok) {
      return configured;
    }
    await deps.consent.record({
      vendorId: configured.value.vendorId,
      decision,
    });
    const current =
      deps.store.readDocument(documentId) ?? emptyRecord(documentId);
    if (decision === "always_vendor") {
      deps.store.addAlwaysVendor(configured.value.vendorId);
    }
    deps.store.writeDocument({
      ...current,
      consent: decision,
      status: current.status === "declined" ? "idle" : current.status,
    });
    return runExtraction(deps, documentId, layer, configured.value, signal);
  };
}

async function decline(
  deps: TermUseCaseDeps,
  documentId: string,
  layer: NonNullable<Awaited<ReturnType<typeof loadTextLayer>>>,
): Promise<Result<TermsState, TermUseCaseError>> {
  const current =
    deps.store.readDocument(documentId) ?? emptyRecord(documentId);
  deps.store.writeDocument({
    ...current,
    status: "declined",
    jobId: null,
  });
  const state = await buildTermsState(deps, documentId, layer);
  publishState(deps, documentId, state);
  return { ok: true, value: state };
}
