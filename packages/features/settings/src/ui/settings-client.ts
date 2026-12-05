export type SettingsDraft = {
  readonly vendorId: string;
  readonly format: string;
  readonly baseUrl: string;
  readonly modelId: string;
  readonly allowedHosts: readonly string[];
  readonly secret: string;
};

export type SettingsStatus = {
  readonly state: "configured" | "unconfigured";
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
