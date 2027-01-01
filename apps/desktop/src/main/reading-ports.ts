import type { AppStorage } from "@oi/platform-node";
import { createChatTransport } from "@oi/providers";
import {
  createRetranslateBlock,
  createTranslateBlock,
  type GlossaryProvider,
  type RetranslateBlock,
  type TranslationStore,
} from "@oi/feature-translation";
import { createLlmTranslationProvider } from "@oi/feature-translation/adapters";
import {
  applyTermExtractionMigrations,
  createSqliteTermStore,
} from "@oi/feature-term-extraction/adapters";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import { createAdoptedPageAdopter } from "./adopted-page-adopter.js";
import { createDesktopBudget } from "./budget-wiring.js";
import type { ExtractEvents } from "./extract-events.js";
import type { ReadingEvents } from "./reading-events.js";
import { observeTranslationStore } from "./translation-block-events.js";
import { createExtractHost, type ExtractHost } from "./extract-host.js";
import type {
  PageAdopter,
  PageExtractor,
  TranslationScheduler,
  WholePageRecognizer,
} from "./ingest-local-types.js";
import { createPageFactsSqliteStore } from "./page-facts-sqlite-store.js";
import {
  emptyChatImages,
  resolveProviderTransport,
  type MemoryPageImages,
  type ProviderBudget,
} from "./provider-transport-wiring.js";
import { createRecognizerAdapter } from "./recognizer-adapter.js";
import { electronSecretCipher } from "./secret-cipher.js";
import type { SettingsEgressHost } from "./settings-egress-host.js";
import { createTranslationScheduler } from "./translation-scheduler.js";
import {
  createDesktopGlossaryProvider,
  isGlossaryReadError,
} from "./terms-glossary.js";

export type DesktopRetranslateBlock = (
  request: Parameters<RetranslateBlock>[0],
) => Promise<
  | Awaited<ReturnType<RetranslateBlock>>
  | {
      readonly ok: false;
      readonly error: {
        readonly code:
          | "provider_not_configured"
          | "consent_required"
          | "egress_refused"
          | "rejected";
      };
    }
>;

export type ReadingPorts = {
  readonly extractor: PageExtractor;
  readonly recognizer: WholePageRecognizer;
  readonly translator: TranslationScheduler;
  readonly adopter: PageAdopter;
  readonly facts: ReturnType<typeof createPageFactsSqliteStore>;
  readonly extract: ExtractHost;
  readonly budget: ProviderBudget;
  readonly retranslateBlock: DesktopRetranslateBlock | undefined;
  readonly close: () => void;
};

export function createReadingPorts(input: {
  readonly storage: AppStorage;
  readonly egress: SettingsEgressHost;
  readonly events: ExtractEvents;
  readonly store: TranslationStore;
  readonly documentExists: (documentId: string) => boolean;
  readonly rememberPageCount: (documentId: string, pageCount: number) => void;
  readonly readingEvents?: ReadingEvents;
}): ReadingPorts {
  const budget = createDesktopBudget(input.storage).gate;
  const store =
    input.readingEvents === undefined
      ? input.store
      : observeTranslationStore(input.store, input.readingEvents);
  const cipher = electronSecretCipher();
  const extract = createExtractHost({
    events: input.events,
    documentExists: input.documentExists,
    rememberPageCount: input.rememberPageCount,
  });
  const readSecret = (slot: string) =>
    readAiSecret(input.storage.layout.secretsFile, cipher, slot);
  const recognizer = createRecognizerAdapter({
    budget,
    resolveTransport: (images) =>
      resolveLiveTransport({
        storage: input.storage,
        capability: "multimodal",
        budget,
        images,
        egress: input.egress,
        readSecret,
      }),
  });
  const adopter = createAdoptedPageAdopter(input.storage);
  applyTermExtractionMigrations(input.storage);
  const glossary = createDesktopGlossaryProvider(
    createSqliteTermStore(input.storage, {
      nowIso: () => new Date().toISOString(),
    }),
  );
  const translator = createTranslationScheduler({
    budget,
    store,
    glossary,
    resolveTransport: () =>
      resolveLiveTransport({
        storage: input.storage,
        capability: "translation",
        budget,
        images: emptyChatImages(),
        egress: input.egress,
        readSecret,
      }),
    adoptedBlocksOf(documentId, revisionId) {
      const listed = adopter.listAdopted(documentId);
      if (!listed.ok) {
        return undefined;
      }
      return listed.value.find((page) => page.revisionId === revisionId)
        ?.blocks;
    },
  });
  const facts = createPageFactsSqliteStore(input.storage);
  return {
    extractor: extract.extractor,
    recognizer,
    translator,
    adopter,
    facts,
    extract,
    budget,
    retranslateBlock: (request) =>
      runLiveRetranslate(
        {
          storage: input.storage,
          store,
          budget,
          egress: input.egress,
          readSecret,
          glossary,
        },
        withLiveBinding(input.storage, request),
      ),
    close() {
      extract.close();
      input.events.close?.();
      facts.dropAll();
    },
  };
}

function resolveLiveTransport(input: {
  readonly storage: AppStorage;
  readonly capability: "multimodal" | "translation";
  readonly budget: ProviderBudget;
  readonly images: MemoryPageImages | ReturnType<typeof emptyChatImages>;
  readonly egress: SettingsEgressHost;
  readonly readSecret: (slot: string) => string | undefined;
}) {
  return resolveProviderTransport({
    binding: readStoredBinding(input.storage, input.capability),
    readSecret: input.readSecret,
    egress: { check: (req) => input.egress.check(req) },
    budget: input.budget,
    images: input.images,
    capability: input.capability,
    createTransport: (chat) => createChatTransport(chat),
  });
}

function withLiveBinding(
  storage: AppStorage,
  request: Parameters<RetranslateBlock>[0],
): Parameters<RetranslateBlock>[0] {
  const binding = readStoredBinding(storage, "translation");
  if (binding === null) {
    return request;
  }
  return {
    ...request,
    vendorId: binding.vendorId,
    capability: "translation",
    providerId: binding.vendorId,
    modelId: binding.modelId,
  };
}

async function runLiveRetranslate(
  input: {
    readonly storage: AppStorage;
    readonly store: TranslationStore;
    readonly budget: ProviderBudget;
    readonly egress: SettingsEgressHost;
    readonly readSecret: (slot: string) => string | undefined;
    readonly glossary: GlossaryProvider;
  },
  request: Parameters<RetranslateBlock>[0],
): ReturnType<DesktopRetranslateBlock> {
  const resolved = resolveLiveTransport({
    storage: input.storage,
    capability: "translation",
    budget: input.budget,
    images: emptyChatImages(),
    egress: input.egress,
    readSecret: input.readSecret,
  });
  if (resolved.status !== "ready") {
    return { ok: false, error: { code: "provider_not_configured" } };
  }
  const egress = await retranslateEgress(input);
  if (egress !== undefined) {
    return egress;
  }
  try {
    return await createRetranslateBlock({
      store: input.store,
      clock: { nowIso: () => new Date().toISOString() },
      translateBlock: createTranslateBlock({
        store: input.store,
        provider: createLlmTranslationProvider({ chat: resolved.chat }),
        budget: input.budget,
        glossary: input.glossary,
        clock: { nowIso: () => new Date().toISOString() },
        delay: { wait: () => Promise.resolve() },
      }),
    })(request);
  } catch (error) {
    if (isGlossaryReadError(error)) {
      return { ok: false, error: { code: "rejected" } };
    }
    throw error;
  }
}

async function retranslateEgress(input: {
  readonly storage: AppStorage;
  readonly egress: SettingsEgressHost;
}): Promise<
  | {
      readonly ok: false;
      readonly error: {
        readonly code: "consent_required" | "egress_refused";
      };
    }
  | undefined
> {
  const binding = readStoredBinding(input.storage, "translation");
  if (binding === null) {
    return undefined;
  }
  const host = binding.allowedHosts[0] ?? hostOf(binding.baseUrl);
  const decision = await input.egress.check({
    vendorId: binding.vendorId,
    capability: "translation",
    host,
  });
  if (decision === "ask") {
    return { ok: false, error: { code: "consent_required" } };
  }
  if (decision === "refused") {
    return { ok: false, error: { code: "egress_refused" } };
  }
  return undefined;
}

function hostOf(baseUrl: string): string {
  try {
    return new URL(baseUrl).host;
  } catch {
    return "unconfigured.invalid";
  }
}
