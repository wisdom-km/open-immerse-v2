import type { EgressConsentRequired } from "@oi/contracts";

import { sameHost } from "../domain/egress-destination.js";

export type PendingConsent = EgressConsentRequired &
  Readonly<{
    host: string;
  }>;

export type EgressSession = {
  pendingFor(vendorId: string, host: string): PendingConsent | undefined;
  pendingByRequest(requestId: string): PendingConsent | undefined;
  remember(pending: PendingConsent): void;
  forget(requestId: string): void;
};

export function createEgressSession(): EgressSession {
  const pending: PendingConsent[] = [];
  return {
    pendingFor(vendorId, host) {
      return pending.find(
        (item) => item.vendorId === vendorId && sameHost(item.host, host),
      );
    },
    pendingByRequest(requestId) {
      return pending.find((item) => item.requestId === requestId);
    },
    remember(item) {
      pending.push(item);
    },
    forget(requestId) {
      const index = pending.findIndex((item) => item.requestId === requestId);
      if (index >= 0) {
        pending.splice(index, 1);
      }
    },
  };
}
