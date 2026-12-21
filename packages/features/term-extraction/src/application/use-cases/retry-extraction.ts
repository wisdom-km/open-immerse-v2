import type { TermsRetryResponse } from "@oi/contracts";
import { parseJobId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { TermExtractionCancel } from "../ports/term-extraction-provider.js";
import type { TermUseCaseError } from "../errors.js";
import { requireConfigured } from "../guards.js";
import { runExtraction } from "../run-extraction.js";
import { emptyRecord, loadTextLayer } from "../snapshot.js";
import type { TermUseCaseDeps } from "../use-case-deps.js";

export type RetryExtraction = (
  documentId: string,
  signal?: TermExtractionCancel,
) => Promise<Result<TermsRetryResponse, TermUseCaseError>>;

export function createRetryExtraction(deps: TermUseCaseDeps): RetryExtraction {
  return async (documentId, signal) => {
    const layer = await loadTextLayer(deps, documentId);
    if (layer === undefined) {
      return { ok: false, error: { code: "not_found" } };
    }
    const configured = requireConfigured(deps);
    if (!configured.ok) {
      return configured;
    }
    const current =
      deps.store.readDocument(documentId) ?? emptyRecord(documentId);
    const consented =
      current.consent !== "none" ||
      deps.store.hasAlwaysVendor(configured.value.vendorId);
    if (!consented) {
      return { ok: false, error: { code: "consent_required" } };
    }
    const jobId = current.jobId ?? deps.jobs.next(documentId);
    const parsed = parseJobId(jobId);
    if (!parsed.ok) {
      return { ok: false, error: { code: "not_found" } };
    }
    deps.store.writeDocument({
      ...current,
      jobId,
      status: current.status === "declined" ? "idle" : current.status,
    });
    const ran = await runExtraction(
      deps,
      documentId,
      layer,
      configured.value,
      signal,
    );
    if (!ran.ok) {
      return ran;
    }
    return { ok: true, value: { jobId: parsed.value } };
  };
}
