import type { DocumentPipelineLock } from "./document-pipeline-lock.js";
import type { IngestEvents } from "./ingest-local-types.js";
import type { ReadingEvents } from "./reading-events.js";

export function createIngestReadingEvents(input: {
  readonly events: ReadingEvents;
  readonly lock: DocumentPipelineLock;
  readonly pageCountOf: (documentId: string) => number;
}): IngestEvents {
  const done = new Map<string, number>();
  return {
    emit(event) {
      const step = progressStep(event.step);
      if (step === undefined) {
        return;
      }
      const jobId = input.lock.current(event.documentId)?.jobId;
      if (jobId === undefined) {
        return;
      }
      const key = `${jobId}:${step}`;
      const next =
        event.status === "succeeded" || event.status === "skipped"
          ? (done.get(key) ?? 0) + 1
          : (done.get(key) ?? 0);
      done.set(key, next);
      input.events.emitProgress({
        jobId,
        documentId: event.documentId,
        step,
        done: next,
        total: input.pageCountOf(event.documentId),
        unit: "pages",
      });
    },
  };
}

function progressStep(step: string): "recognize" | "translate" | undefined {
  if (step === "recognize" || step === "recognize_whole_page") {
    return "recognize";
  }
  if (step === "translate" || step === "translate_page") {
    return "translate";
  }
  return undefined;
}
