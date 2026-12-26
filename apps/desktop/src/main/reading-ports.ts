import type { AppStorage } from "@oi/platform-node";
import { createChatTransport } from "@oi/providers";
import {
  createRetranslateBlock,
  createTranslateBlock,
  type RetranslateBlock,
  type TranslationStore,
} from "@oi/feature-translation";
import { createLlmTranslationProvider } from "@oi/feature-translation/adapters";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import { createAdoptedPageAdopter } from "./adopted-page-adopter.js";
import { createDesktopBudget } from "./budget-wiring.js";
import type { ExtractEvents } from "./extract-events.js";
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

export type DesktopRetranslateBlock = (
  request: Parameters<RetranslateBlock>[0],
) => Promise<
  | Awaited<ReturnType<RetranslateBlock>>
  | {
      readonly ok: false;
      readonly error: { readonly code: "provider_not_configured" };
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
}): ReadingPorts {
  const budget = createDesktopBudget(input.storage).gate;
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
  const translator = createTranslationScheduler({
    budget,
    store: input.store,
    resolveTransport: () =>
      resolveLiveTransport({
        storage: input.storage,
        capability: "translation",
        budget,
        images: emptyChatImages(),
        egress: input.egress,
        readSecret,
      }),
  });
  const facts = createPageFactsSqliteStore(input.storage);
  return {
    extractor: extract.extractor,
    recognizer,
    translator,
    adopter: createAdoptedPageAdopter(input.storage),
    facts,
    extract,
    budget,
    retranslateBlock: (request) =>
      runLiveRetranslate(
        {
          storage: input.storage,
          store: input.store,
          budget,
          egress: input.egress,
          readSecret,
        },
        withLiveBinding(input.storage, request),
      ),
    close() {
      extract.close();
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
  return createRetranslateBlock({
    store: input.store,
    clock: { nowIso: () => new Date().toISOString() },
    translateBlock: createTranslateBlock({
      store: input.store,
      provider: createLlmTranslationProvider({ chat: resolved.chat }),
      budget: input.budget,
      glossary: { entriesFor: () => Promise.resolve([]) },
      clock: { nowIso: () => new Date().toISOString() },
      delay: { wait: () => Promise.resolve() },
    }),
  })(request);
}
