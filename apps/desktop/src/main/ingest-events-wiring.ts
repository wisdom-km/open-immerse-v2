import type { DocumentPipelineLock } from "./document-pipeline-lock.js";
import type { IngestEvents } from "./ingest-local-types.js";
import type { ReadingEvents } from "./reading-events.js";

type ProgressStep = "recognize" | "translate";

export function createIngestReadingEvents(input: {
  readonly events: ReadingEvents;
  readonly lock: DocumentPipelineLock;
  readonly pageCountOf: (documentId: string) => number;
}): IngestEvents {
  const done = new Map<string, Set<number>>();
  return {
    emit(event) {
      const jobId = input.lock.current(event.documentId)?.jobId;
      if (jobId === undefined) {
        return;
      }
      if (event.step === "skip_page") {
        addCompletedPage(done, jobId, "recognize", event.page);
        addCompletedPage(done, jobId, "translate", event.page);
        emitProgress(input, event.documentId, jobId, "recognize", done);
        emitProgress(input, event.documentId, jobId, "translate", done);
        return;
      }
      const step = progressStep(event.step);
      if (step === undefined) {
        return;
      }
      if (event.status === "succeeded") {
        addCompletedPage(done, jobId, step, event.page);
      }
      emitProgress(input, event.documentId, jobId, step, done);
    },
  };
}

function addCompletedPage(
  done: Map<string, Set<number>>,
  jobId: string,
  step: ProgressStep,
  page: number,
): void {
  pagesOf(done, jobId, step).add(page);
}

function emitProgress(
  input: {
    readonly events: ReadingEvents;
    readonly pageCountOf: (documentId: string) => number;
  },
  documentId: string,
  jobId: string,
  step: ProgressStep,
  done: Map<string, Set<number>>,
): void {
  input.events.emitProgress({
    jobId,
    documentId,
    step,
    done: pagesOf(done, jobId, step).size,
    total: input.pageCountOf(documentId),
    unit: "pages",
  });
}

function pagesOf(
  done: Map<string, Set<number>>,
  jobId: string,
  step: ProgressStep,
): Set<number> {
  const key = `${jobId}:${step}`;
  const held = done.get(key);
  if (held !== undefined) {
    return held;
  }
  const created = new Set<number>();
  done.set(key, created);
  return created;
}

function progressStep(step: string): ProgressStep | undefined {
  if (step === "recognize" || step === "recognize_whole_page") {
    return "recognize";
  }
  if (step === "translate" || step === "translate_page") {
    return "translate";
  }
  return undefined;
}
