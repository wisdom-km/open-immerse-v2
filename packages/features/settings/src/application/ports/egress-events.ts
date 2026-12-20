import type { EgressConsentRequired } from "@oi/contracts";

export type EgressEvents = {
  consentRequired(payload: EgressConsentRequired): void;
};

export type RequestIds = {
  next(): string;
};

export type AnsweredClock = {
  nowIso(): string;
};
