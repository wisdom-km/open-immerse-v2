import type { EgressStore } from "../application/ports/egress-store.js";
import {
  EGRESS_PROMPT_DEFAULT,
  type ConsentRecord,
} from "../domain/egress-consent.js";
import { sameHost } from "../domain/egress-destination.js";

export function createMemoryEgressStore(): EgressStore & {
  readonly consents: () => readonly ConsentRecord[];
} {
  let prompt = EGRESS_PROMPT_DEFAULT;
  let consents: ConsentRecord[] = [];
  const trusted: string[] = [];
  return {
    promptEnabled() {
      return { ok: true, value: prompt };
    },
    setPromptEnabled(enabled) {
      prompt = enabled;
      return { ok: true, value: undefined };
    },
    listConsents() {
      return { ok: true, value: [...consents] };
    },
    writeConsents(records) {
      const next = consents.filter(
        (row) =>
          !records.some(
            (item) =>
              item.vendorId === row.vendorId &&
              item.capability === row.capability &&
              sameHost(item.host, row.host),
          ),
      );
      consents = [...next, ...records];
      return { ok: true, value: undefined };
    },
    clearGrants(vendorId) {
      consents = consents.filter(
        (row) => !(row.vendorId === vendorId && row.decision === "granted"),
      );
      return { ok: true, value: undefined };
    },
    trustedHosts() {
      return { ok: true, value: [...trusted] };
    },
    consents() {
      return [...consents];
    },
  };
}
