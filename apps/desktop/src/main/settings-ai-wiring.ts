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
  commands.set("settings.getAiServiceStatus", () =>
    handlers.getAiServiceStatus(),
  );
  return commands;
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
