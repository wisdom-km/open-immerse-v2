import type { IngestStepKind } from "../../domain/ingest-steps.js";

export type IngestProgressEvent = Readonly<{
  documentId: string;
  page: number;
  step: IngestStepKind;
  status: "started" | "succeeded" | "failed" | "skipped" | "stopped";
  atMs: number;
}>;

export type IngestEvents = {
  emit(event: IngestProgressEvent): void;
};
