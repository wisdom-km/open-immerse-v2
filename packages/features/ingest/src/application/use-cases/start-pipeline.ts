import type { Result } from "@oi/kernel";

import {
  ingestFailure,
  type IngestFailure,
} from "../../domain/ingest-failure.js";
import { viewStartsPipeline } from "../../domain/page-extract-mode.js";
import type { IngestView } from "../../domain/ingest-steps.js";
import type { PipelineDeps } from "../pipeline-deps.js";
import { ingestCancelled, type IngestCancel } from "../ports/ingest-cancel.js";
import { runPipeline, type PipelineSuccess } from "../run-pipeline.js";

export type StartPipelineInput = Readonly<{
  documentId: string;
  pageCount: number;
  view: IngestView;
  signal?: IngestCancel;
}>;

export type StartPipeline = (
  input: StartPipelineInput,
) => Promise<Result<PipelineSuccess, IngestFailure>>;

export function createStartPipeline(deps: PipelineDeps): StartPipeline {
  return (input) => startPipeline(deps, input);
}

async function startPipeline(
  deps: PipelineDeps,
  input: StartPipelineInput,
): Promise<Result<PipelineSuccess, IngestFailure>> {
  if (!validStart(input)) {
    return { ok: false, error: ingestFailure("rejected") };
  }
  if (!viewStartsPipeline(input.view)) {
    return { ok: false, error: ingestFailure("not_started") };
  }
  if (ingestCancelled(input.signal)) {
    return { ok: false, error: ingestFailure("cancelled") };
  }
  const registered = deps.registry.register({
    documentId: input.documentId,
    pageCount: input.pageCount,
  });
  if (!registered.ok) {
    return { ok: false, error: ingestFailure("rejected") };
  }
  const started = deps.registry.markPipelineStarted(input.documentId);
  if (!started.ok) {
    return { ok: false, error: ingestFailure("rejected") };
  }
  return runPipeline(deps, {
    documentId: input.documentId,
    pageCount: started.value.pageCount,
    view: input.view,
    pipelineStarted: true,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
}

function validStart(input: StartPipelineInput): boolean {
  return (
    input.documentId.length > 0 &&
    Number.isInteger(input.pageCount) &&
    input.pageCount >= 1
  );
}
