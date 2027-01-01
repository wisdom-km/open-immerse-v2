import { createChatTransport, type ChatTransportDeps } from "@oi/providers";
import type { AppStorage, MigrationSource } from "@oi/platform-node";
import { readSliceMigrations } from "@oi/platform-node";
import type { GlossaryProvider } from "@oi/feature-translation";
import {
  createAddGlossaryEntry,
  createAnswerExtractionConsent,
  createDeleteGlossaryEntry,
  createGetTerms,
  createListGlossary,
  createRetryExtraction,
  createUpdateGlossaryEntry,
  type AddGlossaryEntry,
  type TermExtractionProvider,
  type TermUseCaseDeps,
} from "@oi/feature-term-extraction";
import {
  applyTermExtractionMigrations,
  createLlmTermExtractionProvider,
  createSqliteTermStore,
  termExtractionMigrationsDirectory,
} from "@oi/feature-term-extraction/adapters";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import { createDesktopBudget } from "./budget-wiring.js";
import { wrapTermsBudgetGate } from "./terms-budget-gate.js";
import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import {
  emptyChatImages,
  resolveProviderTransport,
} from "./provider-transport-wiring.js";
import { electronSecretCipher } from "./secret-cipher.js";
import { cancelRunningExtraction } from "./terms-cancel.js";
import { createTermEgressSession } from "./terms-egress.js";
import { createTermsEvents } from "./terms-events.js";
import { createDesktopGlossaryProvider } from "./terms-glossary.js";
import { termsCommandHandlers, type TermsApi } from "./terms-ipc.js";
import { createDesktopTextLayerSource } from "./terms-text-layer.js";

const TERM_CAPABILITY = "term-extraction";

export type TermsHost = {
  readonly handlers: ReadonlyMap<string, IpcCommandHandler>;
  readonly glossary: GlossaryProvider;
  readonly addGlossary: AddGlossaryEntry;
  readonly close: () => void;
  readonly revokeVendor: (vendorId: string) => boolean;
};

export function termExtractionMigrationSources(): readonly MigrationSource[] {
  const read = readSliceMigrations(
    "term-extraction",
    termExtractionMigrationsDirectory(),
  );
  return read.ok ? read.value : [];
}

export function attachTermsHandlers(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  terms: TermsHost | null,
): ReadonlyMap<string, IpcCommandHandler> {
  if (terms === null) {
    return commands;
  }
  const merged = new Map(commands);
  for (const [channel, handler] of terms.handlers) {
    merged.set(channel, handler);
  }
  const withdraw = merged.get("settings.withdrawEgressConsent");
  if (withdraw !== undefined) {
    merged.set("settings.withdrawEgressConsent", async (payload, context) => {
      const result = await withdraw(payload, context);
      if (
        typeof payload === "object" &&
        payload !== null &&
        "vendorId" in payload &&
        typeof payload.vendorId === "string"
      ) {
        terms.revokeVendor(payload.vendorId);
      }
      return result;
    });
  }
  return merged;
}

export function createTermsHost(storage: AppStorage): TermsHost {
  applyTermExtractionMigrations(storage);
  const clock = { nowIso: () => new Date().toISOString() };
  const store = createSqliteTermStore(storage, clock);
  const egress = createTermEgressSession(storage);
  const events = createTermsEvents();
  const controllers = new Map<string, AbortController>();
  const inflight = new Map<string, Promise<unknown>>();
  const budget = createDesktopBudget(storage);
  const gate = wrapTermsBudgetGate(budget);
  const readSecret = (slot: string) =>
    readAiSecret(storage.layout.secretsFile, electronSecretCipher(), slot);
  const deps: TermUseCaseDeps = {
    store,
    textLayer: createDesktopTextLayerSource(storage),
    config: { current: () => currentConfig(storage) },
    provider: liveProvider(storage, egress, gate, readSecret),
    budget: gate,
    egress: egress.check,
    consent: egress.consent,
    quotes: {
      current(_documentId, vendorId) {
        return Promise.resolve(quoteLimits(budget, vendorId));
      },
    },
    events,
    jobs: createJobIds(),
    clock,
  };
  const getTerms = createGetTerms(deps);
  const answer = createAnswerExtractionConsent(deps);
  const retry = createRetryExtraction(deps);
  const addGlossary = createAddGlossaryEntry(deps);
  const api: TermsApi = {
    getTerms,
    answer(documentId, decision) {
      return trackJob(
        inflight,
        documentId,
        runGuarded(store, egress, controllers, storage, documentId, (signal) =>
          answer(documentId, decision, signal),
        ),
      );
    },
    retry(documentId) {
      return runRetry(
        store,
        egress,
        controllers,
        inflight,
        storage,
        documentId,
        (signal) => retry(documentId, signal),
      );
    },
    cancel(documentId, jobId) {
      return cancelRunningExtraction({
        store,
        controllers,
        inflight,
        documentId,
        jobId,
        readState(documentId) {
          return getTerms(documentId);
        },
        publish(id, state) {
          events.publish({ documentId: id, state });
        },
      });
    },
    listGlossary: createListGlossary(deps),
    addGlossary,
    updateGlossary: createUpdateGlossaryEntry(deps),
    deleteGlossary: createDeleteGlossaryEntry(deps),
  };
  const host: TermsHost = {
    handlers: termsCommandHandlers(api),
    glossary: createDesktopGlossaryProvider(store),
    addGlossary,
    close() {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
      inflight.clear();
      events.release();
    },
    revokeVendor(vendorId) {
      return egress.revokeVendor(vendorId);
    },
  };
  return host;
}

function trackJob<T>(
  inflight: Map<string, Promise<unknown>>,
  documentId: string,
  task: Promise<T>,
): Promise<T> {
  inflight.set(documentId, task);
  void task.finally(() => {
    if (inflight.get(documentId) === task) {
      inflight.delete(documentId);
    }
  });
  return task;
}

function runGuarded<T>(
  store: ReturnType<typeof createSqliteTermStore>,
  egress: ReturnType<typeof createTermEgressSession>,
  controllers: Map<string, AbortController>,
  storage: AppStorage,
  documentId: string,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const release = armStoredConsent(store, egress, storage, documentId);
  return run(signalFor(controllers, documentId)).finally(release);
}

async function runRetry(
  store: ReturnType<typeof createSqliteTermStore>,
  egress: ReturnType<typeof createTermEgressSession>,
  controllers: Map<string, AbortController>,
  inflight: Map<string, Promise<unknown>>,
  storage: AppStorage,
  documentId: string,
  run: (signal: AbortSignal) => Promise<{
    ok: boolean;
    value?: { jobId: string };
    error?: { code: string };
  }>,
): Promise<{
  ok: boolean;
  value?: { jobId: string };
  error?: { code: string };
}> {
  reopenDeclined(store, documentId);
  const release = armStoredConsent(store, egress, storage, documentId);
  const pending = trackJob(
    inflight,
    documentId,
    run(signalFor(controllers, documentId)).finally(release),
  );
  for (;;) {
    const current = store.readDocument(documentId);
    if (current?.status === "extracting" && current.jobId !== null) {
      void pending;
      return { ok: true, value: { jobId: current.jobId } };
    }
    const step = await Promise.race([
      pending.then((result) => ({ settled: true as const, result })),
      delay(5).then(() => ({ settled: false as const })),
    ]);
    if (step.settled) {
      return step.result;
    }
  }
}

function reopenDeclined(
  store: ReturnType<typeof createSqliteTermStore>,
  documentId: string,
): void {
  const current = store.readDocument(documentId);
  if (current?.status !== "declined") {
    return;
  }
  store.writeDocument({ ...current, status: "idle" });
}

function armStoredConsent(
  store: ReturnType<typeof createSqliteTermStore>,
  egress: ReturnType<typeof createTermEgressSession>,
  storage: AppStorage,
  documentId: string,
): () => void {
  const config = currentConfig(storage);
  const record = store.readDocument(documentId);
  const always = config !== undefined && store.hasAlwaysVendor(config.vendorId);
  const granted =
    record?.consent === "once" || record?.consent === "always_vendor";
  if (config !== undefined && (always || granted)) {
    void egress.consent.record({
      vendorId: config.vendorId,
      decision:
        always || record?.consent === "always_vendor"
          ? "always_vendor"
          : "once",
    });
  }
  return () => {
    if (config === undefined) {
      return;
    }
    if (!store.hasAlwaysVendor(config.vendorId)) {
      egress.clearOnce(config.vendorId);
    }
  };
}

function currentConfig(
  storage: AppStorage,
):
  | { readonly vendorId: string; readonly model: string; readonly host: string }
  | undefined {
  const binding = readStoredBinding(storage, "term-extraction");
  if (binding === null) {
    return undefined;
  }
  const host = binding.allowedHosts[0] ?? hostOf(binding.baseUrl);
  if (host.length === 0) {
    return undefined;
  }
  return { vendorId: binding.vendorId, model: binding.modelId, host };
}

function liveProvider(
  storage: AppStorage,
  egress: ReturnType<typeof createTermEgressSession>,
  budget: ReturnType<typeof wrapTermsBudgetGate>,
  readSecret: (slot: string) => string | undefined,
): TermExtractionProvider {
  return {
    capabilities() {
      return { streaming: false, idempotent: false };
    },
    extract(request, signal) {
      const chat = chatFor(storage, egress, budget, readSecret);
      if (chat === undefined) {
        return Promise.resolve({
          ok: false,
          error: {
            kind: "service_failed",
            retryable: false,
            retryAfterMs: null,
          },
        });
      }
      return createLlmTermExtractionProvider({ chat }).extract(request, signal);
    },
  };
}

function chatFor(
  storage: AppStorage,
  egress: ReturnType<typeof createTermEgressSession>,
  budget: ReturnType<typeof wrapTermsBudgetGate>,
  readSecret: (slot: string) => string | undefined,
): ChatTransportDeps | undefined {
  const resolved = resolveProviderTransport({
    binding: readStoredBinding(storage, "term-extraction"),
    readSecret,
    egress: { check: (input) => egress.check.check(input) },
    budget,
    images: emptyChatImages(),
    capability: TERM_CAPABILITY,
    createTransport: (chat) => createChatTransport(chat),
  });
  if (resolved.status !== "ready") {
    return undefined;
  }
  return resolved.chat;
}

function quoteLimits(
  budget: ReturnType<typeof createDesktopBudget>,
  vendorId: string,
): {
  estCost: "unknown";
  perPaperCap: number | null;
  monthRemaining: number | null;
} {
  try {
    const limits = budget.store.loadLimits();
    const account = limits.accounts.find(
      (item) =>
        item.vendorId === vendorId && item.capability === TERM_CAPABILITY,
    );
    return {
      estCost: "unknown",
      perPaperCap:
        account?.caps.windows.document ?? limits.windows.document ?? null,
      monthRemaining:
        account?.caps.windows.month ?? limits.windows.month ?? null,
    };
  } catch {
    return { estCost: "unknown", perPaperCap: null, monthRemaining: null };
  }
}

function createJobIds(): TermUseCaseDeps["jobs"] {
  const state = { n: 0 };
  return {
    next() {
      state.n += 1;
      return `term-${String(state.n)}`;
    },
  };
}

function signalFor(
  controllers: Map<string, AbortController>,
  documentId: string,
): AbortSignal {
  controllers.get(documentId)?.abort();
  const controller = new AbortController();
  controllers.set(documentId, controller);
  return controller.signal;
}

function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return "";
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
