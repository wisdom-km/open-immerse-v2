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
        remember(done, jobId, "recognize", event.page);
        remember(done, jobId, "translate", event.page);
        return;
      }
      const step = progressStep(event.step);
      if (step === undefined) {
        return;
      }
      if (event.status === "succeeded") {
        remember(done, jobId, step, event.page);
      }
      input.events.emitProgress({
        jobId,
        documentId: event.documentId,
        step,
        done: pagesOf(done, jobId, step).size,
        total: input.pageCountOf(event.documentId),
        unit: "pages",
      });
    },
  };
}

function remember(
  done: Map<string, Set<number>>,
  jobId: string,
  step: ProgressStep,
  page: number,
): void {
  pagesOf(done, jobId, step).add(page);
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
