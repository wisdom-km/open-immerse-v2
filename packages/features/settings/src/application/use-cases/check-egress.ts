import type {
  EgressCheck,
  EgressCheckInput,
  EgressConsentCapability,
  EgressDecision,
} from "@oi/contracts";

import { capabilitySendProfile } from "../../domain/capability-sends.js";
import {
  decideEgress,
  listedCapabilities,
  type ConsentRecord,
} from "../../domain/egress-consent.js";
import {
  classifyDestinationHost,
  sameHost,
} from "../../domain/egress-destination.js";
import type { EgressSession } from "../egress-session.js";
import type { EgressCatalog } from "../ports/egress-catalog.js";
import type { EgressEvents, RequestIds } from "../ports/egress-events.js";
import type { EgressStore } from "../ports/egress-store.js";

export type CheckEgressDeps = {
  readonly store: EgressStore;
  readonly catalog: EgressCatalog;
  readonly session: EgressSession;
  readonly events: EgressEvents;
  readonly ids: RequestIds;
};

export function createCheckEgress(deps: CheckEgressDeps): EgressCheck {
  return {
    check(input) {
      return Promise.resolve(runCheck(deps, input));
    },
  };
}

function runCheck(
  deps: CheckEgressDeps,
  input: EgressCheckInput,
): EgressDecision {
  try {
    return decideFromStore(deps, input);
  } catch {
    return "ask";
  }
}

function decideFromStore(
  deps: CheckEgressDeps,
  input: EgressCheckInput,
): EgressDecision {
  const prompt = deps.store.promptEnabled();
  const trusted = deps.store.trustedHosts();
  const records = deps.store.listConsents();
  if (!prompt.ok || !trusted.ok || !records.ok) {
    return "ask";
  }
  const vendor = deps.catalog.vendor(input.vendorId);
  const listed = vendor?.capabilities.find(
    (item) => item.id === input.capability,
  );
  const sends =
    listed?.sends ?? capabilitySendProfile(input.capability)?.sends ?? [];
  const decision = decideEgress({
    hostClass: classifyDestinationHost(input.host, trusted.value),
    promptEnabled: prompt.value,
    host: input.host,
    sends,
    record: records.value.find(
      (row) =>
        row.vendorId === input.vendorId &&
        row.capability === input.capability &&
        sameHost(row.host, input.host),
    ),
  });
  if (decision === "ask") {
    maybeEmit(
      deps,
      input,
      vendor?.providerName ?? input.vendorId,
      records.value,
    );
  }
  return decision;
}

function maybeEmit(
  deps: CheckEgressDeps,
  input: EgressCheckInput,
  providerName: string,
  records: readonly ConsentRecord[],
): void {
  if (deps.session.pendingFor(input.vendorId, input.host) !== undefined) {
    return;
  }
  const vendor = deps.catalog.vendor(input.vendorId);
  const current = capabilitiesForAsk(vendor?.capabilities ?? [], input);
  const listed = listedCapabilities(current, records, input.host);
  if (listed.capabilities.length === 0) {
    return;
  }
  const payload = {
    requestId: deps.ids.next(),
    vendorId: input.vendorId,
    providerName,
    capabilities: listed.capabilities,
    isAddition: listed.isAddition,
    host: input.host,
  };
  deps.session.remember(payload);
  deps.events.consentRequired({
    requestId: payload.requestId,
    vendorId: payload.vendorId,
    providerName: payload.providerName,
    capabilities: payload.capabilities,
    isAddition: payload.isAddition,
  });
}

function capabilitiesForAsk(
  configured: readonly EgressConsentCapability[],
  input: EgressCheckInput,
): readonly EgressConsentCapability[] {
  if (configured.some((item) => item.id === input.capability)) {
    return configured;
  }
  const profile = capabilitySendProfile(input.capability);
  if (profile === undefined) {
    return [
      {
        id: input.capability,
        name: input.capability,
        sends: [],
      },
    ];
  }
  return [...configured, profile];
}
