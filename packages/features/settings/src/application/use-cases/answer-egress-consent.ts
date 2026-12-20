import type {
  AnswerEgressConsentError,
  AnswerEgressConsentInput,
} from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { ConsentRecord } from "../../domain/egress-consent.js";
import type { EgressSession, PendingConsent } from "../egress-session.js";
import type { AnsweredClock } from "../ports/egress-events.js";
import type { EgressStore } from "../ports/egress-store.js";

export type AnswerEgressConsent = (
  input: AnswerEgressConsentInput,
) => Result<Readonly<{ vendorId: string }>, AnswerEgressConsentError>;

export type AnswerEgressConsentDeps = {
  readonly store: EgressStore;
  readonly session: EgressSession;
  readonly clock: AnsweredClock;
};

export function createAnswerEgressConsent(
  deps: AnswerEgressConsentDeps,
): AnswerEgressConsent {
  return (input) => answer(deps, input);
}

function answer(
  deps: AnswerEgressConsentDeps,
  input: AnswerEgressConsentInput,
): Result<Readonly<{ vendorId: string }>, AnswerEgressConsentError> {
  const pending = deps.session.pendingByRequest(input.requestId);
  if (pending === undefined) {
    return { ok: false, error: { code: "unknown_request" } };
  }
  if (input.granted !== null) {
    const written = deps.store.writeConsents(
      recordsFromAnswer(pending, input.granted, deps.clock.nowIso()),
    );
    if (!written.ok) {
      return { ok: false, error: { code: "unknown_request" } };
    }
  }
  deps.session.forget(input.requestId);
  return { ok: true, value: { vendorId: pending.vendorId } };
}

function recordsFromAnswer(
  pending: PendingConsent,
  granted: boolean,
  answeredAt: string,
): readonly ConsentRecord[] {
  const decision = granted ? "granted" : "refused";
  return pending.capabilities.map((capability) => ({
    vendorId: pending.vendorId,
    capability: capability.id,
    decision,
    host: pending.host,
    sends: [...capability.sends],
    answeredAt,
  }));
}
