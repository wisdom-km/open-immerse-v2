import type { RouteConfig } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { ingestFailure, type IngestFailure } from "../domain/ingest-failure.js";
import { decideNextIngestStep } from "../domain/ingest-policy.js";
import type {
  IngestView,
  NextIngestStep,
  PageWorkFacts,
} from "../domain/ingest-steps.js";
import { egressForStep, stepNeedsEgress } from "./check-step-egress.js";
import { loadPageFacts } from "./load-page-facts.js";
import type { PipelineDeps } from "./pipeline-deps.js";
import { ingestCancelled, type IngestCancel } from "./ports/ingest-cancel.js";
import type { IngestPortFailure } from "./ports/ingest-port-failure.js";
import { runPageStep } from "./run-page-step.js";

export type PagePipelineResult = Readonly<{
  page: number;
  status: "completed" | "skipped" | "failed";
  retryable: boolean;
}>;

export type PipelineSuccess = Readonly<{
  documentId: string;
  pages: readonly PagePipelineResult[];
  stopped: IngestFailure | null;
}>;

export type PipelineRunInput = Readonly<{
  documentId: string;
  pageCount: number;
  view: IngestView;
  pipelineStarted: boolean;
  signal?: IngestCancel;
}>;

export async function runPipeline(
  deps: PipelineDeps,
  input: PipelineRunInput,
): Promise<Result<PipelineSuccess, IngestFailure>> {
  const route = deps.routes.current();
  if (!route.ok) {
    return { ok: false, error: ingestFailure("rejected") };
  }
  const pages: PagePipelineResult[] = [];
  for (let page = 1; page <= input.pageCount; page += 1) {
    const outcome = await runOnePage(deps, input, route.value, page);
    if (outcome.kind === "halt") {
      return haltResult(input.documentId, pages, outcome.error);
    }
    pages.push(outcome.page);
  }
  return {
    ok: true,
    value: { documentId: input.documentId, pages, stopped: null },
  };
}

type PageRun =
  | Readonly<{ kind: "page"; page: PagePipelineResult }>
  | Readonly<{ kind: "halt"; error: IngestPortFailure }>;

async function runOnePage(
  deps: PipelineDeps,
  input: PipelineRunInput,
  route: RouteConfig | null,
  page: number,
): Promise<PageRun> {
  let reextracts = 0;
  for (let guard = 0; guard < 8; guard += 1) {
    if (ingestCancelled(input.signal)) {
      return { kind: "halt", error: { code: "cancelled", retryable: false } };
    }
    const decided = await decidePageStep(deps, input, route, page);
    if (!decided.ok) {
      return { kind: "halt", error: decided.error };
    }
    emit(deps, input.documentId, page, decided.value, "started");
    const ran = await runPageStep(
      deps,
      input.documentId,
      page,
      decided.value,
      input.signal,
    );
    if (ran.kind === "halt") {
      emit(deps, input.documentId, page, decided.value, "stopped");
      return ran;
    }
    if (ran.kind === "reextract") {
      // 单页最多回退重提 1 次；再缺图按 page_failed，避免极端环境死循环。
      if (reextracts >= 1) {
        emit(deps, input.documentId, page, decided.value, "failed");
        return {
          kind: "page",
          page: { page, status: "failed", retryable: true },
        };
      }
      reextracts += 1;
      continue;
    }
    if (ran.kind === "page_done") {
      emit(deps, input.documentId, page, decided.value, "succeeded");
      return {
        kind: "page",
        page: {
          page,
          status: decided.value.kind === "skip_page" ? "skipped" : "completed",
          retryable: false,
        },
      };
    }
    if (ran.kind === "page_failed") {
      emit(deps, input.documentId, page, decided.value, "failed");
      return {
        kind: "page",
        page: { page, status: "failed", retryable: ran.retryable },
      };
    }
    emit(deps, input.documentId, page, decided.value, "succeeded");
  }
  return {
    kind: "page",
    page: { page, status: "failed", retryable: true },
  };
}

async function decidePageStep(
  deps: PipelineDeps,
  input: PipelineRunInput,
  route: RouteConfig | null,
  page: number,
): Promise<Result<NextIngestStep, IngestPortFailure>> {
  const facts = loadPageFacts(deps, input.documentId, page);
  if (!facts.ok) {
    return facts;
  }
  const peeked = decideNextIngestStep(
    pipelineFacts(input, route, facts.value, null, null),
  );
  if (!stepNeedsEgress(peeked)) {
    return { ok: true, value: peeked };
  }
  const egress = await egressForStep(deps, peeked);
  return {
    ok: true,
    value: decideNextIngestStep(
      pipelineFacts(
        input,
        route,
        facts.value,
        egress.recognition,
        egress.translation,
      ),
    ),
  };
}

function pipelineFacts(
  input: PipelineRunInput,
  route: RouteConfig | null,
  page: PageWorkFacts,
  recognitionEgress: "allow" | "ask" | "refused" | null,
  translationEgress: "allow" | "ask" | "refused" | null,
) {
  return {
    route,
    view: input.view,
    pipelineStarted: input.pipelineStarted,
    cancelled: ingestCancelled(input.signal),
    budgetExhausted: false,
    recognitionEgress,
    translationEgress,
    page,
  };
}

function emit(
  deps: PipelineDeps,
  documentId: string,
  page: number,
  step: NextIngestStep,
  status: "started" | "succeeded" | "failed" | "skipped" | "stopped",
): void {
  deps.events.emit({
    documentId,
    page,
    step: step.kind,
    status: step.kind === "skip_page" ? "skipped" : status,
    atMs: deps.clock.nowMs(),
  });
}

function haltResult(
  documentId: string,
  pages: readonly PagePipelineResult[],
  error: IngestPortFailure,
): Result<PipelineSuccess, IngestFailure> {
  const code = haltCode(error);
  if (pages.length === 0 && code !== "cancelled") {
    return { ok: false, error: ingestFailure(code) };
  }
  return {
    ok: true,
    value: {
      documentId,
      pages,
      stopped: ingestFailure(code),
    },
  };
}

function haltCode(error: IngestPortFailure): IngestFailure["code"] {
  if (
    error.code === "cancelled" ||
    error.code === "budget_exhausted" ||
    error.code === "consent_required" ||
    error.code === "egress_refused"
  ) {
    return error.code;
  }
  return "rejected";
}
