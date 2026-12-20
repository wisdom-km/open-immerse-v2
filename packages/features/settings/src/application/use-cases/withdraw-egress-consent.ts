import type {
  WithdrawEgressConsentError,
  WithdrawEgressConsentInput,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { vendorHasGrant } from "../../domain/egress-consent.js";
import type { EgressStore } from "../ports/egress-store.js";

export type WithdrawEgressConsent = (
  input: WithdrawEgressConsentInput,
) => Result<Readonly<{ vendorId: string }>, WithdrawEgressConsentError>;

export function createWithdrawEgressConsent(deps: {
  readonly store: EgressStore;
}): WithdrawEgressConsent {
  return (input) => withdraw(deps.store, input);
}

function withdraw(
  store: EgressStore,
  input: WithdrawEgressConsentInput,
): Result<Readonly<{ vendorId: string }>, WithdrawEgressConsentError> {
  const records = store.listConsents();
  if (!records.ok || !vendorHasGrant(records.value, input.vendorId)) {
    return { ok: false, error: { code: "consent_not_granted" } };
  }
  const cleared = store.clearGrants(input.vendorId);
  if (!cleared.ok) {
    return { ok: false, error: { code: "consent_not_granted" } };
  }
  return { ok: true, value: { vendorId: input.vendorId } };
}
