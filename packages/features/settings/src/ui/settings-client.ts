export type AiServiceCapability =
  | "multimodal"
  | "translation"
  | "term-extraction"
  | "qa";

export type ChatFormat =
  | "openai-chat"
  | "anthropic-messages"
  | "gemini-generate-content";

export type SettingsDraft = {
  readonly capability: AiServiceCapability;
  readonly vendorId: string;
  readonly format: string;
  readonly baseUrl: string;
  readonly modelId: string;
  readonly allowedHosts: readonly string[];
  readonly secret: string;
};

export type SettingsStatus = {
  readonly multimodal: "configured" | "unconfigured";
  readonly translation: "configured" | "unconfigured";
  readonly termExtraction?: "configured" | "unconfigured";
  readonly qa?: "configured" | "unconfigured";
};

export type SettingsResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string } };

export type SettingsClient = {
  readStatus(): Promise<SettingsResult<SettingsStatus>>;
  save(
    draft: SettingsDraft,
  ): Promise<SettingsResult<{ readonly state: "configured" }>>;
};

export type DebugModeChange =
  | { readonly enabled: true }
  | { readonly enabled: false; readonly deleteFiles: boolean };

export type DiagnosticsState = {
  readonly debugEnabled: boolean;
  readonly logName: "调试日志";
  readonly revealLabel: string;
};

export type ExportPackResult =
  | { readonly cancelled: true }
  | { readonly fileName: string };

export type DiagnosticsClient = {
  readState(): Promise<SettingsResult<DiagnosticsState>>;
  setDebugMode(
    change: DebugModeChange,
  ): Promise<SettingsResult<{ readonly debugEnabled: boolean }>>;
  clearLogs(): Promise<SettingsResult<{ readonly cleared: true }>>;
  exportPack(): Promise<SettingsResult<ExportPackResult>>;
  revealLogs(): Promise<SettingsResult<{ readonly revealed: true }>>;
};
