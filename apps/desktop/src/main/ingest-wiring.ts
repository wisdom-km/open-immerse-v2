import type { AppStorage } from "@oi/platform-node";

import type { SettingsEgressHost } from "./settings-egress-host.js";

import {
  createDocumentPipelineLock,
  type DocumentPipelineLock,
} from "./document-pipeline-lock.js";
import {
  documentTranslationSettled,
  noopStartResult,
  recordedPageCountOf,
} from "./document-translation-complete.js";
import type {
  IngestCancel,
  PageAdopter,
  PageExtractor,
  PipelineDeps,
  ResumeIngest,
  StartPipeline,
  TranslationScheduler,
  WholePageRecognizer,
} from "./ingest-local-types.js";
import {
  createDefaultRouteReader,
  createDesktopDocumentRegistry,
  createDesktopIngestEvents,
  createDesktopPageAdopter,
  createDesktopPageFactsStore,
  createUnavailableExtractor,
  createUnavailableRecognizer,
  createUnavailableTranslator,
} from "./ingest-runtime.js";
import { loadIngestUseCases } from "./ingest-use-cases.js";
import type { IpcCommandHandler } from "./ipc/ipc-router.js";

export const startDocumentChannel = "translation.startDocument";
export const cancelDocumentChannel = "translation.cancelDocument";

export type IngestHost = {
  readonly startPipeline: StartPipeline;
  readonly resumeIngest: ResumeIngest;
  readonly adopter: PageAdopter;
  readonly lock: DocumentPipelineLock;
  readonly startDocument: (input: {
    readonly documentId: string;
    readonly pageCount?: number;
    readonly view?: "compare" | "translation";
  }) => Promise<unknown>;
  readonly resumeDocument: (input: {
    readonly documentId: string;
    readonly view?: "compare" | "translation";
  }) => Promise<unknown>;
  readonly cancelDocument: (input: {
    readonly jobId: string;
  }) => Promise<unknown>;
  readonly whenIdle: (documentId: string) => Promise<void>;
  readonly rememberPageCount: (documentId: string, pageCount: number) => void;
  readonly close: () => void;
};

export type IngestHostOptions = {
  readonly storage: AppStorage | null;
  readonly lock?: DocumentPipelineLock;
  readonly deps?: {
    readonly registry?: PipelineDeps["registry"];
    readonly routes?: PipelineDeps["routes"];
    readonly extractor?: PageExtractor;
    readonly recognizer?: WholePageRecognizer;
    readonly adopter?: PageAdopter;
    readonly translator?: TranslationScheduler;
    readonly facts?: PipelineDeps["facts"];
    readonly egress?: PipelineDeps["egress"];
    readonly egressTargets?: PipelineDeps["egressTargets"];
    readonly events?: PipelineDeps["events"];
    readonly clock?: PipelineDeps["clock"];
  };
  readonly pageCountFor?: (
    documentId: string,
  ) => number | Promise<number | undefined>;
  readonly recordedPageCount?: (documentId: string) => number | undefined;
  readonly documentExists?: (documentId: string) => boolean;
  readonly egressHost?: SettingsEgressHost;
  readonly preflight?: (input: {
    readonly documentId: string;
    readonly pageCount: number;
  }) => Promise<
    | {
        readonly ok: false;
        readonly error: { readonly code: string; readonly retryable: false };
        readonly vendorId?: string;
      }
    | undefined
  >;
  readonly onConsentWait?: (documentId: string, vendorId: string) => void;
  readonly onPipelineSettled?: (
    documentId: string,
    result: unknown,
  ) => void | Promise<void>;
};

export function createIngestHost(options: IngestHostOptions): IngestHost {
  const lock = options.lock ?? createDocumentPipelineLock();
  const adopter = options.deps?.adopter ?? createDesktopPageAdopter();
  const deps = assembleDeps(options, adopter);
  const startPipeline = lazyStart(deps);
  const resumeIngest = lazyResume(deps);
  const registry = deps.registry;
  const pageCounts = new Map<string, number>();
  const running = new Map<string, Promise<void>>();
  const jobs = { n: 0 };
  const closed = { value: false };
  const closedWait = deferred();

  return {
    startPipeline,
    resumeIngest,
    adopter,
    lock,
    rememberPageCount(documentId, pageCount) {
      pageCounts.set(documentId, pageCount);
    },
    startDocument(input) {
      return startAfterPreflight(input);
    },
    resumeDocument(input) {
      const blocked = resumeBlocked(input.documentId, registry, options);
      if (blocked !== undefined) {
        if (canStartInsteadOfResume(blocked, input.documentId, options)) {
          return startAfterPreflight({
            documentId: input.documentId,
            ...(input.view === undefined ? {} : { view: input.view }),
          });
        }
        return Promise.resolve(blocked);
      }
      return launch(input.documentId, () =>
        resumeIngest(
          withSignal(
            {
              documentId: input.documentId,
              view: input.view ?? "compare",
            },
            currentSignal(lock, input.documentId),
          ),
        ),
      );
    },
    cancelDocument(input) {
      if (!lock.cancel(input.jobId)) {
        return Promise.resolve({
          ok: false,
          error: { code: "not_found", retryable: false },
        });
      }
      return Promise.resolve({ ok: true, value: { jobId: input.jobId } });
    },
    whenIdle(documentId) {
      return running.get(documentId) ?? Promise.resolve();
    },
    close() {
      closed.value = true;
      closedWait.resolve();
      for (const documentId of [...running.keys()]) {
        const hold = lock.current(documentId);
        if (hold !== undefined) {
          hold.abort.abort();
        }
      }
      lock.wakeWaiters();
    },
  };

  async function startAfterPreflight(input: {
    readonly documentId: string;
    readonly pageCount?: number;
    readonly view?: "compare" | "translation";
  }): Promise<unknown> {
    const blocked = startBlocked(input.documentId, options, closed.value);
    if (blocked !== undefined) {
      return blocked;
    }
    const runningHold = lock.current(input.documentId);
    if (runningHold?.kind === "pipeline") {
      return reusePipeline(runningHold.jobId);
    }
    const knownPageCount = input.pageCount ?? pageCounts.get(input.documentId);
    const settledCount = recordedPageCountOf(
      input.documentId,
      options.recordedPageCount,
      pageCounts,
      input.pageCount,
    );
    if (
      settledCount !== undefined &&
      documentTranslationSettled(deps.facts, input.documentId, settledCount)
    ) {
      return noopStartResult;
    }
    if (options.preflight !== undefined) {
      const refused = await options.preflight({
        documentId: input.documentId,
        pageCount: knownPageCount ?? 1,
      });
      if (refused !== undefined) {
        if (refused.error.code === "consent_required") {
          if (refused.vendorId !== undefined) {
            options.onConsentWait?.(input.documentId, refused.vendorId);
          }
          if (knownPageCount !== undefined) {
            registry.register({
              documentId: input.documentId,
              pageCount: knownPageCount,
            });
            registry.markPipelineStarted(input.documentId);
          }
        }
        return {
          ok: false,
          error: refused.error,
        };
      }
    }
    return launch(input.documentId, async () => {
      const resolved = await pageCountOf(
        input,
        pageCounts,
        options.pageCountFor,
      );
      if (resolved === undefined) {
        return {
          ok: false,
          error: { code: "not_found", retryable: false },
        };
      }
      return startPipeline(
        withSignal(
          {
            documentId: input.documentId,
            pageCount: resolved,
            view: input.view ?? "compare",
          },
          currentSignal(lock, input.documentId),
        ),
      );
    });
  }

  async function launch(
    documentId: string,
    run: () => Promise<unknown>,
  ): Promise<unknown> {
    if (documentId.length === 0) {
      return {
        ok: false,
        error: { code: "invalid_payload", retryable: false },
      };
    }
    if (isClosed()) {
      return {
        ok: false,
        error: { code: "handler_threw", retryable: true },
      };
    }
    if (
      options.documentExists !== undefined &&
      !options.documentExists(documentId)
    ) {
      return {
        ok: false,
        error: { code: "not_found", retryable: false },
      };
    }
    for (;;) {
      if (isClosed()) {
        return {
          ok: false,
          error: { code: "handler_threw", retryable: true },
        };
      }
      const existing = lock.current(documentId);
      if (existing?.kind === "pipeline") {
        return reusePipeline(existing.jobId);
      }
      if (existing?.kind === "retranslate") {
        await Promise.race([
          lock.waitForRelease(documentId),
          closedWait.promise,
        ]);
        continue;
      }
      const jobId = `pipeline-${String(jobs.n + 1)}`;
      const abort = new AbortController();
      if (!lock.tryBegin(documentId, { jobId, abort, kind: "pipeline" })) {
        continue;
      }
      jobs.n += 1;
      const task = run()
        .then(async (result) => {
          await options.onPipelineSettled?.(documentId, result);
        })
        .catch(() => undefined)
        .then(() => undefined)
        .finally(() => {
          lock.end(documentId, jobId);
          running.delete(documentId);
        });
      running.set(documentId, task);
      return {
        ok: true,
        value: { jobId, reusedBlocks: 0, queuedBlocks: 0 },
      };
    }
  }

  function isClosed(): boolean {
    return closed.value;
  }
}

export function ingestCommandHandlers(
  host: IngestHost,
): ReadonlyMap<string, IpcCommandHandler> {
  return new Map([
    [startDocumentChannel, (payload) => host.startDocument(asStart(payload))],
    [
      cancelDocumentChannel,
      (payload) => host.cancelDocument(asCancel(payload)),
    ],
  ]);
}

function lazyStart(deps: PipelineDeps): StartPipeline {
  return async (input) => {
    const cases = await loadIngestUseCases();
    return cases.createStartPipeline(deps)(input);
  };
}

function lazyResume(deps: PipelineDeps): ResumeIngest {
  return async (input) => {
    const cases = await loadIngestUseCases();
    return cases.createResumeIngest(deps)(input);
  };
}

function assembleDeps(
  options: IngestHostOptions,
  adopter: PageAdopter,
): PipelineDeps {
  const overrides = options.deps ?? {};
  return {
    registry: overrides.registry ?? createDesktopDocumentRegistry(),
    routes: overrides.routes ?? createDefaultRouteReader(),
    extractor: overrides.extractor ?? createUnavailableExtractor(),
    recognizer: overrides.recognizer ?? createUnavailableRecognizer(),
    adopter,
    translator: overrides.translator ?? createUnavailableTranslator(),
    facts: overrides.facts ?? createDesktopPageFactsStore(),
    egress: overrides.egress ?? egressFromHost(options),
    egressTargets: overrides.egressTargets ?? defaultEgressTargets(),
    events: overrides.events ?? createDesktopIngestEvents(),
    clock: overrides.clock ?? { nowMs: () => Date.now() },
  };
}

function egressFromHost(options: IngestHostOptions): PipelineDeps["egress"] {
  if (options.egressHost !== undefined) {
    const host = options.egressHost;
    return { check: (input) => host.check(input) };
  }
  return {
    check() {
      return Promise.resolve("ask");
    },
  };
}

function startBlocked(
  documentId: string,
  options: IngestHostOptions,
  closed: boolean,
): unknown {
  if (documentId.length === 0) {
    return {
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    };
  }
  if (closed) {
    return {
      ok: false,
      error: { code: "handler_threw", retryable: true },
    };
  }
  if (
    options.documentExists !== undefined &&
    !options.documentExists(documentId)
  ) {
    return {
      ok: false,
      error: { code: "not_found", retryable: false },
    };
  }
  return undefined;
}

function canStartInsteadOfResume(
  blocked: unknown,
  documentId: string,
  options: IngestHostOptions,
): boolean {
  if (!isRecord(blocked) || blocked.ok !== false || !isRecord(blocked.error)) {
    return false;
  }
  if (blocked.error.code !== "not_found") {
    return false;
  }
  if (documentId.length === 0) {
    return false;
  }
  return (
    options.documentExists === undefined || options.documentExists(documentId)
  );
}

function resumeBlocked(
  documentId: string,
  registry: PipelineDeps["registry"],
  options: IngestHostOptions,
): unknown {
  if (documentId.length === 0) {
    return {
      ok: false,
      error: { code: "invalid_payload", retryable: false },
    };
  }
  if (
    options.documentExists !== undefined &&
    !options.documentExists(documentId)
  ) {
    return {
      ok: false,
      error: { code: "not_found", retryable: false },
    };
  }
  const registered = registry.read(documentId);
  if (!registered.ok || registered.value === null) {
    return {
      ok: false,
      error: { code: "not_found", retryable: false },
    };
  }
  if (!registered.value.pipelineStarted) {
    return {
      ok: false,
      error: { code: "not_found", retryable: false },
    };
  }
  return undefined;
}

function defaultEgressTargets(): PipelineDeps["egressTargets"] {
  return {
    recognition: {
      vendorId: "unconfigured",
      capability: "multimodal",
      host: "unconfigured.invalid",
    },
    translation: {
      vendorId: "unconfigured",
      capability: "translation",
      host: "unconfigured.invalid",
    },
  };
}

async function pageCountOf(
  input: { readonly documentId: string; readonly pageCount?: number },
  remembered: ReadonlyMap<string, number>,
  lookup:
    | ((documentId: string) => number | Promise<number | undefined>)
    | undefined,
): Promise<number | undefined> {
  if (input.pageCount !== undefined) {
    return input.pageCount;
  }
  const stored = remembered.get(input.documentId);
  if (stored !== undefined) {
    return stored;
  }
  if (lookup === undefined) {
    return undefined;
  }
  const found = await lookup(input.documentId);
  return typeof found === "number" && found >= 1 ? found : undefined;
}

function reusePipeline(jobId: string): unknown {
  return {
    ok: true,
    value: {
      jobId,
      reusedBlocks: 0,
      queuedBlocks: 0,
    },
  };
}

function currentSignal(
  lock: DocumentPipelineLock,
  documentId: string,
): IngestCancel | undefined {
  return lock.current(documentId)?.abort.signal;
}

function withSignal<T extends Record<string, unknown>>(
  input: T,
  signal: IngestCancel | undefined,
): T & { readonly signal?: IngestCancel } {
  if (signal === undefined) {
    return input;
  }
  return { ...input, signal };
}

function asStart(payload: unknown): {
  readonly documentId: string;
  readonly pageCount?: number;
  readonly view?: "compare" | "translation";
} {
  if (!isRecord(payload) || typeof payload.documentId !== "string") {
    return { documentId: "" };
  }
  const view =
    payload.view === "translation" || payload.view === "compare"
      ? payload.view
      : undefined;
  if (typeof payload.pageCount === "number") {
    return view === undefined
      ? { documentId: payload.documentId, pageCount: payload.pageCount }
      : {
          documentId: payload.documentId,
          pageCount: payload.pageCount,
          view,
        };
  }
  return view === undefined
    ? { documentId: payload.documentId }
    : { documentId: payload.documentId, view };
}

function asCancel(payload: unknown): { readonly jobId: string } {
  if (!isRecord(payload) || typeof payload.jobId !== "string") {
    return { jobId: "" };
  }
  return { jobId: payload.jobId };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
