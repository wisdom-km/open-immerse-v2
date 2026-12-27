import { createSettingsEgressCore } from "@oi/feature-settings/main";
import type { AppStorage } from "@oi/platform-node";

export type EgressCheckInput = Readonly<{
  vendorId: string;
  capability: string;
  host: string;
}>;

export type EgressDecision = "allow" | "ask" | "refused";

export type EgressConsentNotice = Readonly<{
  requestId: string;
  vendorId: string;
  providerName: string;
  capabilities: readonly Readonly<{
    id: string;
    name: string;
    sends: readonly string[];
  }>[];
  isAddition: boolean;
}>;

export type ConsentRecordView = Readonly<{
  vendorId: string;
  capability: string;
  decision: "granted" | "refused";
  host: string;
}>;

export type SettingsEgressHost = {
  readonly check: (input: EgressCheckInput) => Promise<EgressDecision>;
  readonly promptEnabled: () => boolean;
  readonly setPrompt: (enabled: boolean) => unknown;
  readonly listDestinations: () => unknown;
  readonly listConsentRecords: () => readonly ConsentRecordView[];
  readonly answer: (input: {
    readonly requestId: string;
    readonly granted: boolean | null;
  }) => unknown;
  readonly withdraw: (input: { readonly vendorId: string }) => unknown;
  readonly subscribeConsentRequired: (
    listener: (payload: EgressConsentNotice) => void,
  ) => () => void;
};

export type SettingsEgressHostOptions = {
  readonly storage: AppStorage;
};

const SELECT_CONSENTS =
  "SELECT vendor_id, capability, decision, host FROM set_egress_consents";

export function createSettingsEgressHost(
  options: SettingsEgressHostOptions,
): SettingsEgressHost {
  const listeners = new Set<(payload: EgressConsentNotice) => void>();
  const core = createSettingsEgressCore(options.storage, {
    consentRequired(payload) {
      const notice = noticeOf(payload);
      if (notice === undefined) {
        return;
      }
      for (const listener of listeners) {
        listener(notice);
      }
    },
  });
  return {
    check(input) {
      return core.check.check(input);
    },
    promptEnabled() {
      return core.promptEnabled();
    },
    setPrompt(enabled) {
      return core.setPrompt({ enabled });
    },
    listDestinations() {
      return core.list();
    },
    listConsentRecords() {
      return readConsentRecords(options.storage);
    },
    answer(input) {
      return core.answer(input);
    },
    withdraw(input) {
      return core.withdraw(input);
    },
    subscribeConsentRequired(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function noticeOf(payload: unknown): EgressConsentNotice | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const requestId = text(payload.requestId);
  const vendorId = text(payload.vendorId);
  const providerName = text(payload.providerName);
  const capabilities = capabilityList(payload.capabilities);
  if (
    requestId === undefined ||
    vendorId === undefined ||
    providerName === undefined ||
    capabilities === undefined ||
    typeof payload.isAddition !== "boolean"
  ) {
    return undefined;
  }
  return {
    requestId,
    vendorId,
    providerName,
    capabilities,
    isAddition: payload.isAddition,
  };
}

function capabilityList(
  value: unknown,
): EgressConsentNotice["capabilities"] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const capabilities: EgressConsentNotice["capabilities"][number][] = [];
  for (const item of value) {
    const capability = capabilityOf(item);
    if (capability === undefined) {
      return undefined;
    }
    capabilities.push(capability);
  }
  return capabilities;
}

function capabilityOf(
  value: unknown,
): EgressConsentNotice["capabilities"][number] | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = text(value.id);
  const name = text(value.name);
  const sends = sendList(value.sends);
  if (id === undefined || name === undefined || sends === undefined) {
    return undefined;
  }
  return { id, name, sends };
}

function sendList(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const sends: string[] = [];
  for (const item of value) {
    const send = text(item);
    if (send === undefined) {
      return undefined;
    }
    sends.push(send);
  }
  return sends;
}

function readConsentRecords(storage: AppStorage): readonly ConsentRecordView[] {
  try {
    return storage.queryAll(SELECT_CONSENTS).flatMap((row) => {
      const record = recordOf(row);
      return record === undefined ? [] : [record];
    });
  } catch {
    return [];
  }
}

function recordOf(row: Record<string, unknown>): ConsentRecordView | undefined {
  const vendorId = text(row.vendor_id);
  const capability = text(row.capability);
  const host = text(row.host);
  const decision = decisionOf(row.decision);
  if (
    vendorId === undefined ||
    capability === undefined ||
    host === undefined ||
    decision === undefined
  ) {
    return undefined;
  }
  return { vendorId, capability, decision, host };
}

function decisionOf(value: unknown): "granted" | "refused" | undefined {
  return value === "granted" || value === "refused" ? value : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
