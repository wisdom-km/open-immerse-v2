import type { TermsChangedPayload } from "@oi/contracts";

export interface TermsEventPublisher {
  publish(payload: TermsChangedPayload): void;
}
