import type {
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
