export type PipelineHoldKind = "pipeline" | "retranslate";

export type PipelineHold = {
  readonly jobId: string;
  readonly abort: AbortController;
  readonly kind: PipelineHoldKind;
};

export type DocumentPipelineLock = {
  current(documentId: string): PipelineHold | undefined;
  tryBegin(documentId: string, hold: PipelineHold): boolean;
  end(documentId: string, jobId: string): void;
  cancel(jobId: string): boolean;
  documentFor(jobId: string): string | undefined;
};

/** 同一 documentId 同时只跑一条 ingest / translation 流水线。 */
export function createDocumentPipelineLock(): DocumentPipelineLock {
  const held = new Map<string, PipelineHold>();
  const jobs = new Map<string, string>();
  return {
    current(documentId) {
      return held.get(documentId);
    },
    tryBegin(documentId, hold) {
      if (held.has(documentId)) {
        return false;
      }
      held.set(documentId, hold);
      jobs.set(hold.jobId, documentId);
      return true;
    },
    end(documentId, jobId) {
      const current = held.get(documentId);
      if (current === undefined || current.jobId !== jobId) {
        return;
      }
      held.delete(documentId);
      jobs.delete(jobId);
    },
    cancel(jobId) {
      const documentId = jobs.get(jobId);
      if (documentId === undefined) {
        return false;
      }
      const current = held.get(documentId);
      if (
        current === undefined ||
        current.jobId !== jobId ||
        current.kind !== "pipeline"
      ) {
        return false;
      }
      current.abort.abort();
      return true;
    },
    documentFor(jobId) {
      return jobs.get(jobId);
    },
  };
}
