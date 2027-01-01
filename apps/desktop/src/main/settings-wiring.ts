import {
  createFileSecretStore,
  createSettingsParseHandlers,
} from "@oi/feature-settings/main";
import type { AppStorage } from "@oi/platform-node";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { electronSecretCipher } from "./secret-cipher.js";
import { revokeTermVendorConsent } from "./terms-egress.js";
import {
  createSettingsEgressHost,
  type SettingsEgressHost,
} from "./settings-egress-host.js";

export function settingsCommandHandlers(
  storage: AppStorage | null,
  host?: SettingsEgressHost,
): ReadonlyMap<string, IpcCommandHandler> {
  if (storage === null) {
    return unavailableSettings();
  }
  return liveSettings(storage, host ?? createSettingsEgressHost({ storage }));
}

function unavailableSettings(): ReadonlyMap<string, IpcCommandHandler> {
  return new Map([
    ["parsing.getParseCapabilities", threw],
    ["settings.getParseServiceStatus", threw],
    ["settings.saveParseService", threw],
    ["settings.getEgressPromptEnabled", threw],
    ["settings.setEgressPromptEnabled", threw],
    ["settings.listEgressDestinations", threw],
    ["settings.answerEgressConsent", threw],
    ["settings.withdrawEgressConsent", threw],
  ]);
}

function liveSettings(
  storage: AppStorage,
  host: SettingsEgressHost,
): ReadonlyMap<string, IpcCommandHandler> {
  const handlers = createSettingsParseHandlers(
    storage,
    createFileSecretStore({
      file: storage.layout.secretsFile,
      cipher: electronSecretCipher(),
    }),
  );
  const commands = new Map<string, IpcCommandHandler>();
  commands.set("parsing.getParseCapabilities", () =>
    handlers.getParseCapabilities(),
  );
  commands.set("settings.getParseServiceStatus", () =>
    handlers.getParseServiceStatus(),
  );
  commands.set("settings.saveParseService", (payload: unknown) =>
    handlers.saveParseService(payload),
  );
  commands.set("settings.getEgressPromptEnabled", () =>
    Promise.resolve({
      ok: true,
      value: { enabled: host.promptEnabled() },
    }),
  );
  commands.set("settings.setEgressPromptEnabled", (payload: unknown) =>
    Promise.resolve(writePrompt(host, payload)),
  );
  commands.set("settings.listEgressDestinations", () =>
    Promise.resolve(asIpc(host.listDestinations())),
  );
  commands.set("settings.answerEgressConsent", (payload: unknown) =>
    Promise.resolve(answerConsent(host, payload)),
  );
  commands.set("settings.withdrawEgressConsent", (payload: unknown) =>
    Promise.resolve(withdrawConsent(host, storage, payload)),
  );
  return commands;
}

function writePrompt(host: SettingsEgressHost, payload: unknown): unknown {
  if (!isRecord(payload) || typeof payload.enabled !== "boolean") {
    return invalidPayload();
  }
  return asIpc(host.setPrompt(payload.enabled));
}

function answerConsent(host: SettingsEgressHost, payload: unknown): unknown {
  const input = answerInput(payload);
  if (input === undefined) {
    return invalidPayload();
  }
  return asIpc(host.answer(input));
}

function withdrawConsent(
  host: SettingsEgressHost,
  storage: AppStorage,
  payload: unknown,
): unknown {
  if (!isRecord(payload) || typeof payload.vendorId !== "string") {
    return invalidPayload();
  }
  if (payload.vendorId.length === 0) {
    return invalidPayload();
  }
  const withdrawn = asIpc(host.withdraw({ vendorId: payload.vendorId }));
  const cleared = revokeTermVendorConsent(storage, payload.vendorId);
  if (cleared && consentMissing(withdrawn)) {
    return { ok: true, value: { vendorId: payload.vendorId } };
  }
  return withdrawn;
}

function consentMissing(result: unknown): boolean {
  return (
    isRecord(result) &&
    result.ok === false &&
    isRecord(result.error) &&
    result.error.code === "consent_not_granted"
  );
}

function answerInput(payload: unknown):
  | {
      readonly requestId: string;
      readonly granted: boolean | null;
    }
  | undefined {
  if (!isRecord(payload) || typeof payload.requestId !== "string") {
    return undefined;
  }
  if (payload.requestId.length === 0) {
    return undefined;
  }
  if (payload.granted !== true && payload.granted !== false) {
    if (payload.granted !== null) {
      return undefined;
    }
  }
  return { requestId: payload.requestId, granted: payload.granted };
}

function asIpc(result: unknown): unknown {
  if (!isRecord(result) || typeof result.ok !== "boolean") {
    return threwValue();
  }
  if (result.ok) {
    return { ok: true, value: result.value };
  }
  if (!isRecord(result.error) || typeof result.error.code !== "string") {
    return threwValue();
  }
  return {
    ok: false,
    error: { code: result.error.code, retryable: false },
  };
}

function invalidPayload(): unknown {
  return {
    ok: false,
    error: { code: "invalid_payload", retryable: false },
  };
}

function threw(): Promise<unknown> {
  return Promise.resolve(threwValue());
}

function threwValue(): unknown {
  return {
    ok: false,
    error: { code: "handler_threw", retryable: true },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
