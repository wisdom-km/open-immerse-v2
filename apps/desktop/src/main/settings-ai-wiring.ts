import {
  createFileSecretStore,
  createSettingsAiHandlers,
} from "@oi/feature-settings/main";
import type { AppStorage } from "@oi/platform-node";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { electronSecretCipher } from "./secret-cipher.js";
import type { SettingsEgressHost } from "./settings-egress-host.js";

export function settingsAiCommandHandlers(
  storage: AppStorage | null,
  host?: SettingsEgressHost,
): ReadonlyMap<string, IpcCommandHandler> {
  if (storage === null) {
    return unavailableAiSettings();
  }
  return liveAiSettings(storage, host);
}

function unavailableAiSettings(): ReadonlyMap<string, IpcCommandHandler> {
  return new Map([
    ["settings.saveAiService", threw],
    ["settings.getAiServiceStatus", threw],
  ]);
}

function liveAiSettings(
  storage: AppStorage,
  host: SettingsEgressHost | undefined,
): ReadonlyMap<string, IpcCommandHandler> {
  const handlers = createSettingsAiHandlers(
    storage,
    createFileSecretStore({
      file: storage.layout.secretsFile,
      cipher: electronSecretCipher(),
    }),
  );
  const commands = new Map<string, IpcCommandHandler>();
  commands.set("settings.saveAiService", async (payload: unknown) => {
    const saved = await handlers.saveAiService(payload);
    noteCatalog(host);
    return saved;
  });
  commands.set("settings.getAiServiceStatus", async () =>
    statusWithTermExtraction(handlers),
  );
  return commands;
}

async function statusWithTermExtraction(
  handlers: ReturnType<typeof createSettingsAiHandlers>,
): Promise<unknown> {
  const status = await handlers.getAiServiceStatus();
  if (!isOkStatus(status)) {
    return status;
  }
  const term = await handlers.getAiService("term-extraction");
  if (!term.ok) {
    return {
      ok: false,
      error: { code: term.error.code, retryable: false },
    };
  }
  const qa = await handlers.getAiService("qa");
  if (!qa.ok) {
    return {
      ok: false,
      error: { code: qa.error.code, retryable: false },
    };
  }
  return {
    ok: true,
    value: {
      multimodal: status.value.multimodal,
      translation: status.value.translation,
      termExtraction: term.value === null ? "unconfigured" : "configured",
      qa: qa.value === null ? "unconfigured" : "configured",
    },
  };
}

function isOkStatus(value: unknown): value is {
  readonly ok: true;
  readonly value: {
    readonly multimodal: "configured" | "unconfigured";
    readonly translation: "configured" | "unconfigured";
  };
} {
  if (!isRecord(value) || value.ok !== true || !isRecord(value.value)) {
    return false;
  }
  return (
    isCapabilityState(value.value.multimodal) &&
    isCapabilityState(value.value.translation)
  );
}

function isCapabilityState(
  value: unknown,
): value is "configured" | "unconfigured" {
  return value === "configured" || value === "unconfigured";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function noteCatalog(host: SettingsEgressHost | undefined): void {
  if (host === undefined) {
    return;
  }
  host.listDestinations();
}

function threw(): Promise<unknown> {
  return Promise.resolve({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
}
