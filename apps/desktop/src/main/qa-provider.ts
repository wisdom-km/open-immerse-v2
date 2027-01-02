import { createLlmChatProvider } from "@oi/feature-qa/adapters";
import type { QaMainDeps } from "@oi/feature-qa/adapters";
import type { AppStorage } from "@oi/platform-node";
import { createChatTransport } from "@oi/providers";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import {
  emptyChatImages,
  resolveProviderTransport,
  type ProviderBudget,
  type ProviderFetch,
} from "./provider-transport-wiring.js";
import { electronSecretCipher } from "./secret-cipher.js";
import type { SettingsEgressHost } from "./settings-egress-host.js";

const QA_CAPABILITY = "qa";

export function createLiveQaProvider(input: {
  readonly storage: AppStorage;
  readonly egress: SettingsEgressHost;
  readonly budget: ProviderBudget;
  readonly fetch?: ProviderFetch;
}): QaMainDeps["provider"] {
  return {
    capabilities() {
      const binding = readStoredBinding(input.storage, "qa");
      return {
        acceptsImages: binding?.capabilities.vision === true,
        streaming: true,
        contextTokens: 8192,
      };
    },
    ask(request, signal) {
      const chat = chatFor(input);
      if (chat === undefined) {
        return failedAsk();
      }
      return createLlmChatProvider({ chat }).ask(request, signal);
    },
  };
}

function chatFor(input: {
  readonly storage: AppStorage;
  readonly egress: SettingsEgressHost;
  readonly budget: ProviderBudget;
  readonly fetch?: ProviderFetch;
}) {
  const resolved = resolveProviderTransport({
    binding: readStoredBinding(input.storage, "qa"),
    readSecret: (slot) =>
      readAiSecret(
        input.storage.layout.secretsFile,
        electronSecretCipher(),
        slot,
      ),
    egress: { check: (req) => input.egress.check(req) },
    budget: input.budget,
    images: emptyChatImages(),
    capability: QA_CAPABILITY,
    createTransport: (chat) => createChatTransport(chat),
    ...(input.fetch === undefined ? {} : { fetch: input.fetch }),
  });
  if (resolved.status !== "ready") {
    return undefined;
  }
  return resolved.chat;
}

function failedAsk(): ReturnType<QaMainDeps["provider"]["ask"]> {
  return {
    async *[Symbol.asyncIterator]() {
      await Promise.resolve();
      yield {
        ok: false,
        error: { kind: "service_failed", retryable: false },
      };
    },
  };
}
