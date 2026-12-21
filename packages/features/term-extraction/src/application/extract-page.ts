import type { Reservation } from "@oi/contracts";
import { parseJobId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { termExtractionCancelled } from "./cancel.js";
import { buildExtractionPrompt } from "../domain/extraction-prompt.js";
import { classifyTermFailure } from "../domain/failure-kind.js";
import { parseExtractionOutput } from "../domain/parse-extraction.js";
import { dedupeTermCandidates, mergeDocTerms } from "../domain/term-dedupe.js";
import { TERM_CAPABILITY } from "../domain/versions.js";
import type { TermUseCaseError } from "./errors.js";
import type { TermExtractionCancel } from "./ports/term-extraction-provider.js";
import type { StoredDocumentTerms } from "./ports/term-store.js";
import type { TextLayerPage } from "./ports/text-layer-source.js";
import type { TermExtractionConfig } from "./ports/term-config.js";
import type { TermUseCaseDeps } from "./use-case-deps.js";

export async function extractPage(
  deps: TermUseCaseDeps,
  documentId: string,
  config: TermExtractionConfig,
  jobId: string,
  page: TextLayerPage,
  record: StoredDocumentTerms,
  signal?: TermExtractionCancel,
): Promise<Result<StoredDocumentTerms, TermUseCaseError>> {
  if (termExtractionCancelled(signal)) {
    return { ok: true, value: stopCancelled(deps, record) };
  }
  const parsedJob = parseJobId(jobId);
  if (!parsedJob.ok) {
    return { ok: false, error: { code: "not_found" } };
  }
  const reserved = await deps.budget.reserve({
    vendorId: config.vendorId,
    capability: TERM_CAPABILITY,
    jobId: parsedJob.value,
    documentId,
    requests: 1,
    pages: 1,
    tokens: Math.max(1, Math.ceil(page.text.length * 0.4)),
  });
  if (!reserved.ok) {
    failStored(deps, record, "budget_exhausted");
    return { ok: false, error: { code: reserved.error.code } };
  }
  return sendPage(deps, page, record, reserved.value, signal);
}

async function sendPage(
  deps: TermUseCaseDeps,
  page: TextLayerPage,
  record: StoredDocumentTerms,
  reservation: Reservation,
  signal?: TermExtractionCancel,
): Promise<Result<StoredDocumentTerms, TermUseCaseError>> {
  const extracted = await deps.provider.extract(
    {
      prompt: buildExtractionPrompt({ page: page.page, text: page.text }),
      reservation,
    },
    signal,
  );
  if (!extracted.ok) {
    return failPage(deps, record, reservation, extracted.error.kind);
  }
  const parsed = parseExtractionOutput(
    extracted.value.text,
    page.page,
    page.blockId,
  );
  if (parsed === undefined) {
    await deps.budget.settle(reservation.id, extracted.value.usage);
    return { ok: true, value: failStored(deps, record, "model_error") };
  }
  await deps.budget.settle(reservation.id, extracted.value.usage);
  const incoming = dedupeTermCandidates(
    parsed.map((candidate) => ({
      ...candidate,
      blockId: candidate.blockId || page.blockId,
      sourceBlockId: candidate.sourceBlockId || page.sourceBlockId,
    })),
  );
  const next: StoredDocumentTerms = {
    ...record,
    terms: mergeDocTerms(record.terms, incoming),
    completedPages: [...record.completedPages, page.page],
    pagesDone: record.completedPages.length + 1,
    spent: addSpent(record.spent, extracted.value.usage.tokens),
  };
  deps.store.writeDocument(next);
  return { ok: true, value: next };
}

async function failPage(
  deps: TermUseCaseDeps,
  record: StoredDocumentTerms,
  reservation: Reservation,
  kind: Parameters<typeof classifyTermFailure>[0],
): Promise<Result<StoredDocumentTerms, TermUseCaseError>> {
  const classified = classifyTermFailure(kind);
  if (classified === "cancelled") {
    await deps.budget.release(reservation.id);
    return { ok: true, value: stopCancelled(deps, record) };
  }
  await deps.budget.settle(reservation.id, {
    requests: 1,
    pages: 1,
    tokens: "unknown",
  });
  return {
    ok: true,
    value: failStored(
      deps,
      record,
      classified === "budget_exhausted" ? "budget_exhausted" : classified,
    ),
  };
}

function stopCancelled(
  deps: TermUseCaseDeps,
  record: StoredDocumentTerms,
): StoredDocumentTerms {
  const next: StoredDocumentTerms = {
    ...record,
    status: record.terms.length === 0 ? "declined" : "failed",
    failureKind: record.terms.length === 0 ? null : "network",
    jobId: null,
  };
  deps.store.writeDocument(next);
  return next;
}

function failStored(
  deps: TermUseCaseDeps,
  record: StoredDocumentTerms,
  failureKind: "network" | "model_error" | "budget_exhausted",
): StoredDocumentTerms {
  const next: StoredDocumentTerms = {
    ...record,
    status: "failed",
    failureKind,
    jobId: null,
  };
  deps.store.writeDocument(next);
  return next;
}

function addSpent(
  current: number | "unknown",
  tokens: number | "unknown",
): number | "unknown" {
  if (current === "unknown" || tokens === "unknown") {
    return "unknown";
  }
  return current + tokens;
}
