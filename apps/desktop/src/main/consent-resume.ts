import type { SettingsEgressHost } from "./settings-egress-host.js";

export type ConsentWaitList = {
  readonly wait: (vendorId: string, documentId: string) => void;
  readonly take: (vendorId: string) => readonly string[];
  readonly clear: (vendorId: string) => void;
  readonly clearAll: () => void;
};

export type ConsentResumeHandlers = {
  readonly onGranted: (vendorId: string) => void;
  readonly onDismissed: (vendorId: string) => void;
};

export function createConsentWaitList(): ConsentWaitList {
  const waiting = new Map<string, Set<string>>();
  return {
    wait(vendorId, documentId) {
      const current = waiting.get(vendorId) ?? new Set<string>();
      current.add(documentId);
      waiting.set(vendorId, current);
    },
    take(vendorId) {
      const current = waiting.get(vendorId);
      waiting.delete(vendorId);
      return current === undefined ? [] : [...current];
    },
    clear(vendorId) {
      waiting.delete(vendorId);
    },
    clearAll() {
      waiting.clear();
    },
  };
}

export function attachConsentResume(
  host: SettingsEgressHost,
  handlers: ConsentResumeHandlers,
): void {
  const original = host.answer.bind(host);
  Object.assign(host, {
    answer(input: {
      readonly requestId: string;
      readonly granted: boolean | null;
    }) {
      const result = original(input);
      const vendorId = answeredVendorId(result);
      if (vendorId === undefined) {
        return result;
      }
      if (input.granted === true) {
        handlers.onGranted(vendorId);
      } else {
        handlers.onDismissed(vendorId);
      }
      return result;
    },
  });
}

export function consentStopVendor(
  result: unknown,
): "consent_required" | undefined {
  if (!isRecord(result)) {
    return undefined;
  }
  if (result.ok === false && isRecord(result.error)) {
    return result.error.code === "consent_required"
      ? "consent_required"
      : undefined;
  }
  if (
    result.ok === true &&
    isRecord(result.value) &&
    isRecord(result.value.stopped)
  ) {
    return result.value.stopped.code === "consent_required"
      ? "consent_required"
      : undefined;
  }
  return undefined;
}

function answeredVendorId(result: unknown): string | undefined {
  if (!isRecord(result) || result.ok !== true || !isRecord(result.value)) {
    return undefined;
  }
  if (
    typeof result.value.vendorId === "string" &&
    result.value.vendorId.length > 0
  ) {
    return result.value.vendorId;
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
