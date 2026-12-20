import type {
  EgressConsentBadge,
  EgressConsentCapability,
  EgressDecision,
  EgressSendKind,
} from "@oi/contracts";

import { sameSends } from "./capability-sends.js";
import { sameHost, type HostClass } from "./egress-destination.js";

export type { EgressSendKind };

export type ConsentDecision = "granted" | "refused";

export type ConsentRecord = Readonly<{
  vendorId: string;
  capability: string;
  decision: ConsentDecision;
  host: string;
  sends: readonly EgressSendKind[];
  answeredAt: string;
}>;

export type ConsentCheck = Readonly<{
  hostClass: HostClass;
  promptEnabled: boolean;
  hostAllowed: boolean;
  host: string;
  sends: readonly EgressSendKind[];
  record: ConsentRecord | undefined;
}>;

export const EGRESS_PROMPT_DEFAULT = true;

export function decideEgress(input: ConsentCheck): EgressDecision {
  if (input.hostClass !== "remote") {
    return "allow";
  }
  if (!input.promptEnabled) {
    return "allow";
  }
  if (!recordCovers(input)) {
    return "ask";
  }
  if (input.record?.decision === "granted") {
    return "allow";
  }
  if (input.record?.decision === "refused") {
    return "refused";
  }
  return "ask";
}

export function recordCovers(input: ConsentCheck): boolean {
  const record = input.record;
  if (record === undefined || !input.hostAllowed) {
    return false;
  }
  return (
    sameHost(record.host, input.host) && sameSends(record.sends, input.sends)
  );
}

export function destinationBadge(
  promptEnabled: boolean,
  decision: ConsentDecision,
): EgressConsentBadge {
  if (!promptEnabled) {
    return "prompt_disabled";
  }
  return decision;
}

export function listedCapabilities(
  current: readonly EgressConsentCapability[],
  records: readonly ConsentRecord[],
  host: string,
): {
  readonly capabilities: readonly EgressConsentCapability[];
  readonly isAddition: boolean;
} {
  const granted = records.filter(
    (record) =>
      record.decision === "granted" &&
      sameHost(record.host, host) &&
      current.some(
        (item) =>
          item.id === record.capability && sameSends(item.sends, record.sends),
      ),
  );
  const pending = current.filter(
    (item) =>
      !granted.some((record) => record.capability === item.id) &&
      !stillRefused(item, records, host),
  );
  return {
    capabilities: pending,
    isAddition: granted.length > 0 && pending.length > 0,
  };
}

function stillRefused(
  item: EgressConsentCapability,
  records: readonly ConsentRecord[],
  host: string,
): boolean {
  return records.some(
    (record) =>
      record.capability === item.id &&
      record.decision === "refused" &&
      sameHost(record.host, host) &&
      sameSends(record.sends, item.sends),
  );
}

export function vendorHasGrant(
  records: readonly ConsentRecord[],
  vendorId: string,
): boolean {
  return records.some(
    (record) => record.vendorId === vendorId && record.decision === "granted",
  );
}
