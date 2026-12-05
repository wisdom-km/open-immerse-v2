import { writeFileSync } from "node:fs";

import { createClearDebugLogs } from "../application/use-cases/clear-debug-logs.js";
import { createSetDebugMode } from "../application/use-cases/debug-mode.js";
import { createDiagnosticState } from "../application/use-cases/diagnostic-state.js";
import { createExportBundle } from "../application/use-cases/export-bundle.js";
import { createRevealLogs } from "../application/use-cases/reveal-logs.js";
import type { SettingsSummary } from "../domain/redaction-rules.js";
import { readProductLog } from "./read-product-events.js";
import { revealDebugDirectory } from "./reveal-debug-folder.js";
import { sha256Hex } from "./sha256.js";

export { revealDebugDirectory };

type DiagnosticLogger = {
  setDebugMode(
    change:
      | { readonly enabled: true }
      | { readonly enabled: false; readonly deleteFiles: boolean },
  ): void;
  clearDebugLogs(): void;
};

export type DiagnosticHandlerDeps = {
  readonly logger: DiagnosticLogger;
  readonly appDataDirectory: string;
  readonly version: string;
  readonly platform: string;
  readonly chooseSavePath: () => string | null;
  readonly revealDebugFolder: () => boolean;
  readonly readSettings: () => SettingsSummary | Promise<SettingsSummary>;
};

export type DiagnosticHandlerResult =
  | { readonly ok: true; readonly value: unknown }
  | {
      readonly ok: false;
      readonly error: { readonly code: string; readonly retryable: false };
    };

export type DiagnosticHandler = (
  payload: unknown,
) => DiagnosticHandlerResult | Promise<DiagnosticHandlerResult>;

export function createDiagnosticHandlers(
  deps: DiagnosticHandlerDeps,
): ReadonlyMap<string, DiagnosticHandler> {
  const enabled = { current: false };
  const setMode = createSetDebugMode({
    apply(change) {
      deps.logger.setDebugMode(change);
      enabled.current = change.enabled;
    },
  });
  const clearLogs = createClearDebugLogs({
    clear() {
      deps.logger.clearDebugLogs();
    },
  });
  const readState = createDiagnosticState({
    enabled: () => enabled.current,
    platform: deps.platform,
  });
  const reveal = createRevealLogs({
    reveal: () => deps.revealDebugFolder(),
  });
  return new Map<string, DiagnosticHandler>([
    ["diagnostics.getState", () => ({ ok: true, value: readState() })],
    ["diagnostics.setDebugMode", (payload) => withRetryable(setMode(payload))],
    ["diagnostics.clearDebugLogs", () => clearLogs()],
    ["diagnostics.exportPack", () => exportCurrent(deps)],
    ["diagnostics.revealLogs", () => withRetryable(reveal())],
  ]);
}

async function exportCurrent(
  deps: DiagnosticHandlerDeps,
): Promise<DiagnosticHandlerResult> {
  const settings = await deps.readSettings();
  const read = readProductLog(deps.appDataDirectory);
  const exportPack = createExportBundle({
    source: () => ({
      version: deps.version,
      platform: deps.platform,
      settings,
      events: read.events,
      omitted: read.omitted,
      dropped: { body: "", translation: "", prompt: "" },
    }),
    digest: sha256Hex,
    choosePath: () => deps.chooseSavePath(),
    write: writePack,
  });
  return withRetryable(exportPack());
}

function writePack(filePath: string, json: string): boolean {
  try {
    writeFileSync(filePath, json, { encoding: "utf8" });
    return true;
  } catch {
    return false;
  }
}

function withRetryable(result: {
  readonly ok: boolean;
  readonly value?: unknown;
  readonly error?: { readonly code: string };
}): DiagnosticHandlerResult {
  if (result.ok) {
    return { ok: true, value: result.value };
  }
  return {
    ok: false,
    error: { code: result.error?.code ?? "handler_threw", retryable: false },
  };
}
