import { createDiagnosticHandlers } from "@oi/feature-diagnostics/main";
import {
  createFileSecretStore,
  createSettingsParseHandlers,
} from "@oi/feature-settings/main";
import { createFileLogger, type AppStorage } from "@oi/platform-node";

import type { IpcCommandHandler } from "./ipc/ipc-router.js";
import { electronSecretCipher } from "./secret-cipher.js";

export type DiagnosticHost = {
  readonly logger: ReturnType<typeof createFileLogger>;
  readonly appDataDirectory: string;
  readonly version: string;
  readonly platform: string;
  readonly chooseSavePath: () => string | null;
  readonly revealDebugFolder: () => boolean;
};

const channels = [
  "diagnostics.getState",
  "diagnostics.setDebugMode",
  "diagnostics.clearDebugLogs",
  "diagnostics.exportPack",
  "diagnostics.revealLogs",
] as const;

export function attachDiagnosticCommands(
  commands: ReadonlyMap<string, IpcCommandHandler>,
  storage: AppStorage | null,
  host: DiagnosticHost | undefined,
): ReadonlyMap<string, IpcCommandHandler> {
  const merged = new Map(commands);
  for (const [channel, handler] of diagnosticHandlers(storage, host)) {
    merged.set(channel, handler);
  }
  return merged;
}

function diagnosticHandlers(
  storage: AppStorage | null,
  host: DiagnosticHost | undefined,
): ReadonlyMap<string, IpcCommandHandler> {
  if (host === undefined) {
    return unavailable();
  }
  const handlers = createDiagnosticHandlers({
    logger: host.logger,
    appDataDirectory: host.appDataDirectory,
    version: host.version,
    platform: host.platform,
    chooseSavePath: host.chooseSavePath,
    revealDebugFolder: host.revealDebugFolder,
    readSettings: () => readParseState(storage),
  });
  const commands = new Map<string, IpcCommandHandler>();
  for (const [channel, handler] of handlers) {
    commands.set(channel, (payload) => Promise.resolve(handler(payload)));
  }
  return commands;
}

function unavailable(): ReadonlyMap<string, IpcCommandHandler> {
  return new Map(channels.map((channel) => [channel, threw]));
}

function threw(): Promise<unknown> {
  return Promise.resolve({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
}

async function readParseState(
  storage: AppStorage | null,
): Promise<"configured" | "unconfigured" | "unavailable"> {
  if (storage === null) {
    return "unavailable";
  }
  try {
    return await parseState(storage);
  } catch {
    return "unavailable";
  }
}

async function parseState(
  storage: AppStorage,
): Promise<"configured" | "unconfigured" | "unavailable"> {
  const handlers = createSettingsParseHandlers(
    storage,
    createFileSecretStore({
      file: storage.layout.secretsFile,
      cipher: electronSecretCipher(),
    }),
  );
  const result = await handlers.getParseServiceStatus();
  if (!result.ok || result.value === undefined) {
    return "unavailable";
  }
  return result.value.state;
}
