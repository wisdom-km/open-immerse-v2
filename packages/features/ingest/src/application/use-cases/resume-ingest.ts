import type { Result } from "@oi/kernel";

import {
  ingestFailure,
  type IngestFailure,
} from "../../domain/ingest-failure.js";
import type { IngestView } from "../../domain/ingest-steps.js";
import type { PipelineDeps } from "../pipeline-deps.js";
import { ingestCancelled, type IngestCancel } from "../ports/ingest-cancel.js";
import { runPipeline, type PipelineSuccess } from "../run-pipeline.js";

export type ResumeIngestInput = Readonly<{
  documentId: string;
  view?: IngestView;
  signal?: IngestCancel;
}>;

export type ResumeIngest = (
  input: ResumeIngestInput,
) => Promise<Result<PipelineSuccess, IngestFailure>>;

export function createResumeIngest(deps: PipelineDeps): ResumeIngest {
  return (input) => resumeIngest(deps, input);
}

async function resumeIngest(
  deps: PipelineDeps,
  input: ResumeIngestInput,
): Promise<Result<PipelineSuccess, IngestFailure>> {
  if (input.documentId.length === 0) {
    return { ok: false, error: ingestFailure("rejected") };
  }
  if (ingestCancelled(input.signal)) {
    return { ok: false, error: ingestFailure("cancelled") };
  }
  const registered = deps.registry.read(input.documentId);
  if (!registered.ok) {
    return { ok: false, error: ingestFailure("rejected") };
  }
  if (registered.value === null) {
    return { ok: false, error: ingestFailure("not_found") };
  }
  if (!registered.value.pipelineStarted) {
    return { ok: false, error: ingestFailure("not_started") };
  }
  return runPipeline(deps, {
    documentId: input.documentId,
    pageCount: registered.value.pageCount,
    view: input.view ?? "compare",
    pipelineStarted: true,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
}
