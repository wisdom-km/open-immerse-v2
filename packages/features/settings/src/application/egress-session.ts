import type { EgressConsentRequired } from "@oi/contracts";

export type PendingConsent = EgressConsentRequired &
  Readonly<{
    host: string;
  }>;

export type EgressSession = {
  pendingFor(vendorId: string): PendingConsent | undefined;
  pendingByRequest(requestId: string): PendingConsent | undefined;
  remember(pending: PendingConsent): void;
  forget(requestId: string): void;
};

export function createEgressSession(): EgressSession {
  const byVendor = new Map<string, PendingConsent>();
  const byRequest = new Map<string, PendingConsent>();
  return {
    pendingFor(vendorId) {
      return byVendor.get(vendorId);
    },
    pendingByRequest(requestId) {
      return byRequest.get(requestId);
    },
    remember(pending) {
      byVendor.set(pending.vendorId, pending);
      byRequest.set(pending.requestId, pending);
    },
    forget(requestId) {
      const pending = byRequest.get(requestId);
      byRequest.delete(requestId);
      if (pending !== undefined) {
        byVendor.delete(pending.vendorId);
      }
    },
  };
}
