import {
  createFileSecretStore,
  createSettingsEgressCore,
  createSettingsParseHandlers,
} from "@oi/feature-settings/main";
import type { AppStorage } from "@oi/platform-node";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { electronSecretCipher } from "./secret-cipher.js";

export function settingsCommandHandlers(
  storage: AppStorage | null,
): ReadonlyMap<string, IpcCommandHandler> {
  if (storage === null) {
    return unavailableSettings();
  }
  return liveSettings(storage);
}

function unavailableSettings(): ReadonlyMap<string, IpcCommandHandler> {
  return new Map([
    ["parsing.getParseCapabilities", threw],
    ["settings.getParseServiceStatus", threw],
    ["settings.saveParseService", threw],
    ["settings.getEgressPromptEnabled", threw],
  ]);
}

function liveSettings(
  storage: AppStorage,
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
    readEgressPromptEnabled(storage),
  );
  return commands;
}

function readEgressPromptEnabled(storage: AppStorage): Promise<unknown> {
  const core = createSettingsEgressCore(storage, {
    consentRequired() {
      return undefined;
    },
  });
  return Promise.resolve({
    ok: true,
    value: { enabled: core.promptEnabled() },
  });
}

function threw(): Promise<unknown> {
  return Promise.resolve({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
}
