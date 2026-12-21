import type { LibraryMain } from "@oi/feature-library/main";

import { createDocumentPipelineLock } from "./document-pipeline-lock.js";
import {
  createIngestHost,
  ingestCommandHandlers,
  type IngestHost,
} from "./ingest-wiring.js";
import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import {
  createTranslationHost,
  translationCommandHandlers,
  type TranslationHost,
} from "./translation-wiring.js";

export type ReadingPipeline = {
  readonly ingest: IngestHost;
  readonly translation: TranslationHost;
  readonly close: () => void;
};

export function createReadingPipeline(main: LibraryMain): ReadingPipeline {
  const lock = createDocumentPipelineLock();
  const ingest = createIngestHost({
    storage: main.storage,
    lock,
    documentExists: (documentId) => libraryHas(main, documentId),
    pageCountFor: () => 1,
  });
  const translation = createTranslationHost({
    storage: main.storage,
    adopter: ingest.adopter,
    lock,
  });
  return {
    ingest,
    translation,
    close() {
      ingest.close();
      translation.close();
    },
  };
}

export function readingPipelineCommandHandlers(
  pipeline: ReadingPipeline,
): ReadonlyMap<string, IpcCommandHandler> {
  const commands = new Map<string, IpcCommandHandler>();
  for (const [channel, handler] of ingestCommandHandlers(pipeline.ingest)) {
    commands.set(channel, handler);
  }
  for (const [channel, handler] of translationCommandHandlers(
    pipeline.translation,
  )) {
    commands.set(channel, handler);
  }
  return commands;
}

function libraryHas(main: LibraryMain, documentId: string): boolean {
  const port = main.openPort;
  if (port === null) {
    return false;
  }
  if (port.parseEntryId(documentId) === undefined) {
    return false;
  }
  const found = port.readProgressPage(documentId);
  return found.ok && found.value !== null;
}
