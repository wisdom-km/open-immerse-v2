import {
  createFileSecretStore,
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
  return commands;
}

function threw(): Promise<unknown> {
  return Promise.resolve({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
}
