import type { NextIngestStep } from "../domain/ingest-steps.js";
import type { PipelineDeps } from "./pipeline-deps.js";
import type { IngestCancel } from "./ports/ingest-cancel.js";
import { ingestCancelled } from "./ports/ingest-cancel.js";
import {
  ingestPortFailure,
  type IngestPortFailure,
} from "./ports/ingest-port-failure.js";

export type StepOutcome =
  | Readonly<{ kind: "continue" }>
  | Readonly<{ kind: "reextract" }>
  | Readonly<{ kind: "page_done" }>
  | Readonly<{ kind: "page_failed"; retryable: boolean }>
  | Readonly<{ kind: "halt"; error: IngestPortFailure }>;

export async function runPageStep(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  step: NextIngestStep,
  signal: IngestCancel | undefined,
): Promise<StepOutcome> {
  if (ingestCancelled(signal) || step.kind === "stop") {
    return haltFromStep(step, signal);
  }
  if (step.kind === "skip_page") {
    return { kind: "page_done" };
  }
  if (step.kind === "fail_page") {
    return { kind: "page_failed", retryable: step.retryable };
  }
  if (step.kind === "extract_page") {
    return extractPage(deps, documentId, page, signal);
  }
  if (step.kind === "recognize_whole_page") {
    return recognizePage(deps, documentId, page, signal);
  }
  if (step.kind === "adopt_page" || step.kind === "adopt_text_layer") {
    return adoptPage(deps, documentId, page, step.kind);
  }
  return translatePage(deps, documentId, page, signal);
}

function haltFromStep(
  step: NextIngestStep,
  signal: IngestCancel | undefined,
): StepOutcome {
  if (
    ingestCancelled(signal) ||
    (step.kind === "stop" && step.reason === "cancelled")
  ) {
    return { kind: "halt", error: ingestPortFailure("cancelled") };
  }
  if (step.kind === "stop") {
    return { kind: "halt", error: ingestPortFailure(mapStop(step.reason)) };
  }
  return { kind: "continue" };
}

function mapStop(
  reason: Extract<NextIngestStep, { kind: "stop" }>["reason"],
): IngestPortFailure["code"] {
  if (reason === "not_started" || reason === "route_missing") {
    return "rejected";
  }
  return reason;
}

async function extractPage(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  signal: IngestCancel | undefined,
): Promise<StepOutcome> {
  const extracted = await deps.extractor.extract({
    documentId,
    page,
    ...(signal === undefined ? {} : { signal }),
  });
  if (!extracted.ok) {
    return failOrHalt(extracted.error);
  }
  const written = deps.facts.writeExtracted(documentId, extracted.value);
  return written.ok ? { kind: "continue" } : failOrHalt(written.error);
}

async function recognizePage(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  signal: IngestCancel | undefined,
): Promise<StepOutcome> {
  const extracted = deps.facts.readExtracted(documentId, page);
  if (!extracted.ok) {
    return failOrHalt(extracted.error);
  }
  if (extracted.value === null) {
    return missingExtracted(deps, documentId, page);
  }
  const recognized = await deps.recognizer.recognize({
    documentId,
    pageImage: extracted.value.image,
    textLayer: extracted.value.textLayer,
    ...(signal === undefined ? {} : { signal }),
  });
  if (!recognized.ok) {
    return recognitionFailed(deps, documentId, page, recognized.error);
  }
  if (recognized.value.page !== page) {
    return recognitionFailed(
      deps,
      documentId,
      page,
      ingestPortFailure("rejected"),
    );
  }
  const written = deps.facts.writeRecognition(documentId, recognized.value);
  return written.ok ? { kind: "continue" } : failOrHalt(written.error);
}

function recognitionFailed(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  error: IngestPortFailure,
): StepOutcome {
  if (isHalt(error)) {
    return { kind: "halt", error };
  }
  deps.facts.markRecognitionFailure(documentId, page, error.retryable);
  return { kind: "page_failed", retryable: error.retryable };
}

function adoptPage(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  kind: "adopt_page" | "adopt_text_layer",
): StepOutcome {
  const extracted = deps.facts.readExtracted(documentId, page);
  if (!extracted.ok) {
    return failOrHalt(extracted.error);
  }
  if (extracted.value === null) {
    return missingExtracted(deps, documentId, page);
  }
  const adopted =
    kind === "adopt_text_layer"
      ? deps.adopter.adoptTextLayer({
          documentId,
          textLayer: extracted.value.textLayer,
        })
      : adoptFromRecognition(deps, documentId, page, extracted.value.textLayer);
  if (!adopted.ok) {
    return failOrHalt(adopted.error);
  }
  const marked = deps.facts.markAdopted(documentId, page);
  return marked.ok ? { kind: "continue" } : failOrHalt(marked.error);
}

function adoptFromRecognition(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  textLayer: Parameters<
    PipelineDeps["adopter"]["adoptRecognition"]
  >[0]["textLayer"],
): ReturnType<PipelineDeps["adopter"]["adoptRecognition"]> {
  const recognition = deps.facts.readRecognition(documentId, page);
  if (!recognition.ok) {
    return recognition;
  }
  if (recognition.value === null) {
    return { ok: false, error: ingestPortFailure("rejected") };
  }
  return deps.adopter.adoptRecognition({
    documentId,
    recognition: recognition.value,
    textLayer,
  });
}

async function translatePage(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  signal: IngestCancel | undefined,
): Promise<StepOutcome> {
  const adopted = deps.adopter.readAdopted(documentId, page);
  if (!adopted.ok) {
    return failOrHalt(adopted.error);
  }
  if (adopted.value === null) {
    return { kind: "page_failed", retryable: true };
  }
  const translated = await deps.translator.translatePage({
    documentId,
    revisionId: adopted.value.revisionId,
    page,
    blocks: adopted.value.blocks,
    ...(signal === undefined ? {} : { signal }),
  });
  if (!translated.ok) {
    return translationFailed(deps, documentId, page, translated.error);
  }
  const marked = deps.facts.markTranslation(documentId, page, translated.value);
  if (!marked.ok) {
    return failOrHalt(marked.error);
  }
  if (translated.value.complete) {
    return { kind: "page_done" };
  }
  return {
    kind: "page_failed",
    retryable: translated.value.retryable,
  };
}

function translationFailed(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  error: IngestPortFailure,
): StepOutcome {
  if (isHalt(error)) {
    return { kind: "halt", error };
  }
  deps.facts.markTranslation(documentId, page, {
    complete: false,
    failed: true,
    retryable: error.retryable,
  });
  return { kind: "page_failed", retryable: error.retryable };
}

function missingExtracted(
  deps: PipelineDeps,
  documentId: string,
  page: number,
): StepOutcome {
  const cleared = deps.facts.clearExtracted(documentId, page);
  if (!cleared.ok) {
    return failOrHalt(cleared.error);
  }
  return { kind: "reextract" };
}

function failOrHalt(error: IngestPortFailure): StepOutcome {
  if (isHalt(error)) {
    return { kind: "halt", error };
  }
  return { kind: "page_failed", retryable: error.retryable };
}

function isHalt(error: IngestPortFailure): boolean {
  return (
    error.code === "cancelled" ||
    error.code === "budget_exhausted" ||
    error.code === "consent_required" ||
    error.code === "egress_refused"
  );
}
