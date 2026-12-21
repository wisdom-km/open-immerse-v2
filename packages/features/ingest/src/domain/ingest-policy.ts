import type { EgressDecision } from "@oi/contracts";

import {
  needsWholePageRecognition,
  viewStartsPipeline,
} from "./page-extract-mode.js";
import type {
  NextIngestStep,
  PageWorkFacts,
  PipelineFacts,
} from "./ingest-steps.js";

export function decideNextIngestStep(facts: PipelineFacts): NextIngestStep {
  const halted = haltReason(facts);
  if (halted !== undefined) {
    return { kind: "stop", reason: halted };
  }
  const route = facts.route;
  if (route === null) {
    return { kind: "stop", reason: "route_missing" };
  }
  if (pageDone(facts.page)) {
    return { kind: "skip_page" };
  }
  const failed = failedPage(facts.page);
  if (failed !== undefined) {
    return failed;
  }
  if (!facts.page.extracted) {
    return { kind: "extract_page" };
  }
  return afterExtract(facts, route);
}

export function egressBlocks(decision: EgressDecision | null): boolean {
  return decision === "ask" || decision === "refused";
}

export function pageDone(page: PageWorkFacts): boolean {
  return page.adopted && page.translationComplete;
}

function haltReason(
  facts: PipelineFacts,
):
  | "cancelled"
  | "route_missing"
  | "not_started"
  | "budget_exhausted"
  | undefined {
  if (facts.cancelled) {
    return "cancelled";
  }
  if (facts.route === null) {
    return "route_missing";
  }
  if (!facts.pipelineStarted && !viewStartsPipeline(facts.view)) {
    return "not_started";
  }
  if (facts.budgetExhausted) {
    return "budget_exhausted";
  }
  return undefined;
}

function failedPage(page: PageWorkFacts): NextIngestStep | undefined {
  if (page.recognitionFailed && !page.recognitionRetryable && !page.adopted) {
    return { kind: "fail_page", retryable: false };
  }
  if (page.translationFailed && !page.translationRetryable && page.adopted) {
    return { kind: "fail_page", retryable: false };
  }
  return undefined;
}

function afterExtract(
  facts: PipelineFacts,
  route: NonNullable<PipelineFacts["route"]>,
): NextIngestStep {
  const textLayer = facts.page.textLayer ?? "none";
  if (needsWholePageRecognition(route, textLayer) && !facts.page.adopted) {
    return recognizeOrAdopt(facts);
  }
  if (!facts.page.adopted) {
    return { kind: "adopt_text_layer" };
  }
  return translateOrSkip(facts);
}

function recognizeOrAdopt(facts: PipelineFacts): NextIngestStep {
  if (!facts.page.recognized) {
    const blocked = egressStop(facts.recognitionEgress);
    if (blocked !== undefined) {
      return blocked;
    }
    return { kind: "recognize_whole_page" };
  }
  return { kind: "adopt_page" };
}

function translateOrSkip(facts: PipelineFacts): NextIngestStep {
  if (facts.page.translationComplete) {
    return { kind: "skip_page" };
  }
  const blocked = egressStop(facts.translationEgress);
  if (blocked !== undefined) {
    return blocked;
  }
  return { kind: "translate_page" };
}

function egressStop(
  decision: EgressDecision | null,
): NextIngestStep | undefined {
  if (decision === "ask") {
    return { kind: "stop", reason: "consent_required" };
  }
  if (decision === "refused") {
    return { kind: "stop", reason: "egress_refused" };
  }
  return undefined;
}
