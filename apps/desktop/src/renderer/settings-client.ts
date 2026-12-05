import type {
  DebugModeChange,
  DiagnosticsClient,
  DiagnosticsState,
  ExportPackResult,
  SettingsClient,
  SettingsDraft,
  SettingsResult,
  SettingsStatus,
} from "@oi/feature-settings/ui";

type DesktopSettings = {
  getParseServiceStatus(
    input: Record<string, never>,
  ): Promise<SettingsResult<SettingsStatus>>;
  saveParseService(
    input: SettingsDraft,
  ): Promise<SettingsResult<{ readonly state: "configured" }>>;
};

export function desktopSettingsClient(): SettingsClient {
  return {
    readStatus() {
      const settings = readSettings();
      if (settings === undefined) {
        return Promise.resolve({
          ok: false,
          error: { code: "handler_threw" },
        });
      }
      return settings.getParseServiceStatus({});
    },
    save(draft) {
      const settings = readSettings();
      if (settings === undefined) {
        return Promise.resolve({
          ok: false,
          error: { code: "handler_threw" },
        });
      }
      return settings.saveParseService({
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

function readSettings(): DesktopSettings | undefined {
  const host: { oi?: { readonly settings?: DesktopSettings } } = window;
  return host.oi?.settings;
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
