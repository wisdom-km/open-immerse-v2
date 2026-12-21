import type {
  IngestEvents,
  IngestProgressEvent,
} from "../application/ports/ingest-events.js";

export type MemoryIngestEvents = IngestEvents & {
  readonly events: IngestProgressEvent[];
};

export function createMemoryIngestEvents(): MemoryIngestEvents {
  const events: IngestProgressEvent[] = [];
  return {
    events,
    emit(event) {
      events.push(event);
    },
  };
}
