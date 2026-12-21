export type TermConsentDecision = "cancel" | "once" | "always_vendor";

export interface TermEgressConsent {
  record(input: {
    vendorId: string;
    decision: TermConsentDecision;
  }): Promise<void>;
}
