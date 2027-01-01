import type {
  DebugModeChange,
  DiagnosticsClient,
  DiagnosticsState,
  ExportPackResult,
} from "@oi/feature-settings/ui";

import {
  missingHandler,
  readSettingsOi,
  type AiServiceBinding,
  type AiServiceDraft,
  type AiServiceStatus,
  type CommandResult,
  type EgressDestination,
} from "./settings-oi.js";

export type SettingsResult<T> = CommandResult<T>;

export type AiSettingsClient = {
  readStatus(): Promise<SettingsResult<AiServiceStatus>>;
  readTermExtractionConfigured(): Promise<SettingsResult<boolean>>;
  save(draft: AiServiceDraft): Promise<SettingsResult<AiServiceBinding>>;
};

export type EgressSettingsClient = {
  readPromptEnabled(): Promise<SettingsResult<{ readonly enabled: boolean }>>;
  setPromptEnabled(
    enabled: boolean,
  ): Promise<SettingsResult<{ readonly enabled: boolean }>>;
  listDestinations(): Promise<SettingsResult<readonly EgressDestination[]>>;
  withdraw(
    vendorId: string,
  ): Promise<SettingsResult<{ readonly vendorId: string }>>;
};

export function desktopAiSettingsClient(): AiSettingsClient {
  return {
    readStatus() {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      return settings.getAiServiceStatus({});
    },
    async readTermExtractionConfigured() {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      if (typeof settings.listEgressDestinations !== "function") {
        return { ok: true, value: false };
      }
      const listed = await settings.listEgressDestinations();
      if (!listed.ok) {
        return listed;
      }
      return {
        ok: true,
        value: listed.value.some((destination) =>
          destination.capabilities.some(
            (item) => item.id === "term-extraction",
          ),
        ),
      };
    },
    save(draft) {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      return settings.saveAiService({
        capability: draft.capability,
        vendorId: draft.vendorId,
        format: draft.format,
        baseUrl: draft.baseUrl,
        modelId: draft.modelId,
        allowedHosts: [...draft.allowedHosts],
        secret: draft.secret,
      });
    },
  };
}

export function desktopEgressSettingsClient(): EgressSettingsClient {
  return {
    readPromptEnabled() {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      return settings.getEgressPromptEnabled();
    },
    setPromptEnabled(enabled) {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      return settings.setEgressPromptEnabled({ enabled });
    },
    listDestinations() {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      return settings.listEgressDestinations();
    },
    withdraw(vendorId) {
      const settings = readSettingsOi();
      if (settings === undefined) {
        return missingHandler();
      }
      return settings.withdrawEgressConsent({ vendorId });
    },
  };
}

type DesktopDiagnostics = {
  getState(
    input: Record<string, never>,
  ): Promise<SettingsResult<DiagnosticsState>>;
  setDebugMode(
    input: DebugModeChange,
  ): Promise<SettingsResult<{ readonly debugEnabled: boolean }>>;
  clearDebugLogs(
    input: Record<string, never>,
  ): Promise<SettingsResult<{ readonly cleared: true }>>;
  exportPack(
    input: Record<string, never>,
  ): Promise<SettingsResult<ExportPackResult>>;
  revealLogs(
    input: Record<string, never>,
  ): Promise<SettingsResult<{ readonly revealed: true }>>;
};

export function desktopDiagnosticsClient(): DiagnosticsClient {
  return {
    readState() {
      return callDiagnostics((diagnostics) => diagnostics.getState({}));
    },
    setDebugMode(change) {
      return callDiagnostics((diagnostics) => diagnostics.setDebugMode(change));
    },
    clearLogs() {
      return callDiagnostics((diagnostics) => diagnostics.clearDebugLogs({}));
    },
    exportPack() {
      return callDiagnostics((diagnostics) => diagnostics.exportPack({}));
    },
    revealLogs() {
      return callDiagnostics((diagnostics) => diagnostics.revealLogs({}));
    },
  };
}

function callDiagnostics<T>(
  read: (diagnostics: DesktopDiagnostics) => Promise<SettingsResult<T>>,
): Promise<SettingsResult<T>> {
  const diagnostics = readDiagnostics();
  if (diagnostics === undefined) {
    return Promise.resolve({ ok: false, error: { code: "handler_threw" } });
  }
  return read(diagnostics);
}

function readDiagnostics(): DesktopDiagnostics | undefined {
  const host: { oi?: { readonly diagnostics?: DesktopDiagnostics } } = window;
  return host.oi?.diagnostics;
}
