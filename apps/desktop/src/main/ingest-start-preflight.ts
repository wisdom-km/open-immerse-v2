import type { AppStorage } from "@oi/platform-node";

import { readAiSecret, readStoredBinding } from "./ai-binding-reader.js";
import { createDesktopBudget } from "./budget-wiring.js";
import { ingestEgressTargets } from "./ingest-egress-targets.js";
import { electronSecretCipher } from "./secret-cipher.js";
import type { SettingsEgressHost } from "./settings-egress-host.js";

export type StartPreflightFailure = Readonly<{
  ok: false;
  error: { readonly code: string; readonly retryable: false };
  readonly vendorId?: string;
}>;

export async function preflightTranslationStart(input: {
  readonly storage: AppStorage;
  readonly egress: SettingsEgressHost;
  readonly documentId: string;
}): Promise<StartPreflightFailure | undefined> {
  if (!providersConfigured(input.storage)) {
    return fail("provider_not_configured");
  }
  const budget = budgetBlock(input.storage, input.documentId);
  if (budget !== undefined) {
    return budget;
  }
  return egressBlock(input);
}

function providersConfigured(storage: AppStorage): boolean {
  return (
    capabilityReady(storage, "translation") &&
    capabilityReady(storage, "multimodal")
  );
}

function capabilityReady(
  storage: AppStorage,
  capability: "translation" | "multimodal",
): boolean {
  const binding = readStoredBinding(storage, capability);
  if (binding === null) {
    return false;
  }
  const secret = readAiSecret(
    storage.layout.secretsFile,
    electronSecretCipher(),
    binding.credentialSlot,
  );
  return secret !== undefined && secret.length > 0;
}

function budgetBlock(
  storage: AppStorage,
  documentId: string,
): StartPreflightFailure | undefined {
  const budget = createDesktopBudget(storage);
  const translation = budget.checkBudget({
    vendorId: vendorOf(storage, "translation"),
    capability: "translation",
    documentId,
    requests: 1,
    pages: 0,
    tokens: 0,
  });
  if (!translation.ok) {
    return fail(translation.error.code);
  }
  const recognition = budget.checkBudget({
    vendorId: vendorOf(storage, "multimodal"),
    capability: "multimodal",
    documentId,
    requests: 1,
    pages: 1,
    tokens: 0,
  });
  if (!recognition.ok) {
    return fail(recognition.error.code);
  }
  return undefined;
}

async function egressBlock(input: {
  readonly storage: AppStorage;
  readonly egress: SettingsEgressHost;
}): Promise<StartPreflightFailure | undefined> {
  const targets = ingestEgressTargets(input.storage);
  const recognition = await input.egress.check(targets.recognition);
  if (recognition === "refused") {
    return fail("egress_refused");
  }
  if (recognition === "ask") {
    return {
      ...fail("consent_required"),
      vendorId: targets.recognition.vendorId,
    };
  }
  const translation = await input.egress.check(targets.translation);
  if (translation === "refused") {
    return fail("egress_refused");
  }
  if (translation === "ask") {
    return {
      ...fail("consent_required"),
      vendorId: targets.translation.vendorId,
    };
  }
  return undefined;
}

function vendorOf(
  storage: AppStorage,
  capability: "translation" | "multimodal",
): string {
  return readStoredBinding(storage, capability)?.vendorId ?? "unconfigured";
}

function fail(code: string): StartPreflightFailure {
  return { ok: false, error: { code, retryable: false } };
}
