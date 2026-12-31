import type { LibraryMain } from "@oi/feature-library/main";
import {
  applyTranslationMigrations,
  createSqliteTranslationStore,
} from "@oi/feature-translation/adapters";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import {
  attachConsentResume,
  consentStopVendor,
  createConsentWaitList,
} from "./consent-resume.js";
import { createDocumentPipelineLock } from "./document-pipeline-lock.js";
import { createExtractEvents } from "./extract-events.js";
import { ingestEgressTargets } from "./ingest-egress-targets.js";
import { preflightTranslationStart } from "./ingest-start-preflight.js";
import {
  createIngestHost,
  ingestCommandHandlers,
  type IngestHost,
  type IngestHostOptions,
} from "./ingest-wiring.js";
import { createIngestReadingEvents } from "./ingest-events-wiring.js";
import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { createPageCountResolver } from "./page-count-resolver.js";
import { createReadingEvents, type ReadingEvents } from "./reading-events.js";
import { createReadingPorts, type ReadingPorts } from "./reading-ports.js";
import { electronSecretCipher } from "./secret-cipher.js";
import type { SettingsEgressHost } from "./settings-egress-host.js";
import {
  createTranslationHost,
  translationCommandHandlers,
  type TranslationHost,
} from "./translation-wiring.js";

export type ReadingPipeline = {
  readonly ingest: IngestHost;
  readonly translation: TranslationHost;
  readonly events: ReadingEvents;
  readonly ports: ReadingPorts | null;
  readonly close: () => void;
};

export type ReadingPipelineOptions = {
  readonly egress?: SettingsEgressHost;
};

export function createReadingPipeline(
  main: LibraryMain,
  options: ReadingPipelineOptions = {},
): ReadingPipeline {
  const lock = createDocumentPipelineLock();
  const events = createReadingEvents();
  const waits = createConsentWaitList();
  const consent = {
    starting: undefined as string | undefined,
    dismissed: new Set<string>(),
  };
  const countsRef: {
    current: ReturnType<typeof createPageCountResolver> | undefined;
  } = { current: undefined };
  const ports = openPorts(
    main,
    options.egress,
    events,
    (documentId, pageCount) => {
      countsRef.current?.remember(documentId, pageCount);
    },
  );
  const counts = createPageCountResolver({
    storage: main.storage,
    extractor: ports?.extractor ?? missingExtractor(),
  });
  countsRef.current = counts;
  const ingest = createIngestHost({
    storage: main.storage,
    lock,
    documentExists: (documentId) => libraryHas(main, documentId),
    pageCountFor: (documentId) => counts.resolve(documentId),
    recordedPageCount: (documentId) => counts.recorded(documentId),
    ...(options.egress === undefined ? {} : { egressHost: options.egress }),
    ...pipelineGuards(main, options.egress, waits, consent),
    ...(ports === null
      ? {}
      : {
          deps: {
            extractor: ports.extractor,
            recognizer: ports.recognizer,
            translator: ports.translator,
            adopter: ports.adopter,
            facts: ports.facts,
            ...(main.storage === null
              ? {}
              : { egressTargets: ingestEgressTargets(main.storage) }),
            events: createIngestReadingEvents({
              events,
              lock,
              pageCountOf: (documentId) =>
                ports.extract.pageCountOf(documentId) ??
                counts.recorded(documentId) ??
                0,
            }),
          },
        }),
  });
  const translation = createTranslationHost({
    storage: main.storage,
    adopter: ingest.adopter,
    lock,
    documentExists: (documentId) => libraryHas(main, documentId),
    pageCountOf: (documentId) =>
      ports?.extract.pageCountOf(documentId) ?? counts.recorded(documentId),
    ...(ports?.retranslateBlock === undefined
      ? {}
      : {
          retranslateBlock: ports.retranslateBlock,
          providerConfigured: () => translationReady(main),
        }),
  });
  bindEgressEvents(options.egress, events);
  bindConsentWaits(options.egress, waits, consent);
  if (options.egress !== undefined) {
    attachConsentResume(options.egress, {
      onGranted(vendorId) {
        consent.dismissed.delete(vendorId);
        for (const documentId of waits.take(vendorId)) {
          void ingest.resumeDocument({ documentId });
        }
      },
      onDismissed(vendorId) {
        waits.clear(vendorId);
        consent.dismissed.add(vendorId);
      },
    });
  }
  return {
    ingest: releaseFactsOnCancel(ingest, ports),
    translation,
    events,
    ports,
    close() {
      waits.clearAll();
      consent.dismissed.clear();
      consent.starting = undefined;
      try {
        ports?.close();
      } catch {
        // 窗口关闭时提取宿主释放失败不得打断退出。
      }
      ingest.close();
      translation.close();
      events.release();
    },
  };
}

function releaseFactsOnCancel(
  ingest: IngestHost,
  ports: ReadingPorts | null,
): IngestHost {
  if (ports === null) {
    return ingest;
  }
  return {
    ...ingest,
    async cancelDocument(input) {
      const documentId = ingest.lock.documentFor(input.jobId);
      const result = await ingest.cancelDocument(input);
      if (documentId !== undefined) {
        ports.facts.dropDocument(documentId);
      }
      return result;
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
  commands.set("pdfExtract.submitPageExtract", (payload) =>
    pipeline.ports === null
      ? Promise.resolve({
          ok: false,
          error: { code: "handler_threw", retryable: true },
        })
      : pipeline.ports.extract.submit(payload),
  );
  return commands;
}

function openPorts(
  main: LibraryMain,
  egress: SettingsEgressHost | undefined,
  readingEvents: ReadingEvents,
  rememberPageCount: (documentId: string, pageCount: number) => void,
): ReadingPorts | null {
  if (main.storage === null || egress === undefined) {
    return null;
  }
  applyTranslationMigrations(main.storage);
  return createReadingPorts({
    storage: main.storage,
    egress,
    events: createExtractEvents(),
    store: createSqliteTranslationStore(main.storage),
    documentExists: (documentId) => libraryHas(main, documentId),
    rememberPageCount,
    readingEvents,
  });
}

function pipelineGuards(
  main: LibraryMain,
  egress: SettingsEgressHost | undefined,
  waits: ReturnType<typeof createConsentWaitList>,
  consent: { starting: string | undefined; dismissed: Set<string> },
): Pick<
  IngestHostOptions,
  "preflight" | "onConsentWait" | "onPipelineSettled"
> {
  if (main.storage === null || egress === undefined) {
    return {};
  }
  const storage = main.storage;
  return {
    preflight: async (input) => {
      consent.starting = input.documentId;
      try {
        return await preflightTranslationStart({
          storage,
          egress,
          documentId: input.documentId,
        });
      } finally {
        consent.starting = undefined;
      }
    },
    onConsentWait: (documentId, vendorId) => {
      waits.wait(vendorId, documentId);
    },
    onPipelineSettled: (documentId, result) => {
      if (consentStopVendor(result) === undefined) {
        return;
      }
      rememberConsentWaits(storage, waits, consent.dismissed, documentId);
    },
  };
}

function rememberConsentWaits(
  storage: NonNullable<LibraryMain["storage"]>,
  waits: ReturnType<typeof createConsentWaitList>,
  dismissed: ReadonlySet<string>,
  documentId: string,
): void {
  const targets = ingestEgressTargets(storage);
  for (const target of [targets.recognition, targets.translation]) {
    if (!dismissed.has(target.vendorId)) {
      waits.wait(target.vendorId, documentId);
    }
  }
}

function bindConsentWaits(
  egress: SettingsEgressHost | undefined,
  waits: ReturnType<typeof createConsentWaitList>,
  consent: { starting: string | undefined; dismissed: Set<string> },
): void {
  if (egress === undefined) {
    return;
  }
  egress.subscribeConsentRequired((payload) => {
    consent.dismissed.delete(payload.vendorId);
    if (consent.starting !== undefined) {
      waits.wait(payload.vendorId, consent.starting);
    }
  });
}

function bindEgressEvents(
  egress: SettingsEgressHost | undefined,
  events: ReadingEvents,
): void {
  if (egress === undefined) {
    return;
  }
  egress.subscribeConsentRequired((payload) => {
    events.emitEgressConsentRequired(payload);
  });
}

function missingExtractor() {
  return {
    extract() {
      return Promise.resolve({
        ok: false as const,
        error: { code: "rejected" as const, retryable: false },
      });
    },
  };
}

function translationReady(main: LibraryMain): boolean {
  if (main.storage === null) {
    return false;
  }
  const binding = readStoredBinding(main.storage, "translation");
  if (binding === null) {
    return false;
  }
  const secret = readAiSecret(
    main.storage.layout.secretsFile,
    electronSecretCipher(),
    binding.credentialSlot,
  );
  return secret !== undefined && secret.length > 0;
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
