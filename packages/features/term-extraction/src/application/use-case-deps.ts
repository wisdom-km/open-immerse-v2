import type { BudgetGate, EgressCheck } from "@oi/contracts";

import type { TermJobIds } from "./ports/job-ids.js";
import type { QuoteLimitsSource } from "./ports/quote-limits.js";
import type { TermClock } from "./ports/term-clock.js";
import type { TermConfigSource } from "./ports/term-config.js";
import type { TermEgressConsent } from "./ports/term-egress-consent.js";
import type { TermExtractionProvider } from "./ports/term-extraction-provider.js";
import type { TermStore } from "./ports/term-store.js";
import type { TermsEventPublisher } from "./ports/terms-events.js";
import type { TextLayerSource } from "./ports/text-layer-source.js";

export type TermUseCaseDeps = Readonly<{
  store: TermStore;
  textLayer: TextLayerSource;
  config: TermConfigSource;
  provider: TermExtractionProvider;
  budget: BudgetGate;
  egress: EgressCheck;
  consent: TermEgressConsent;
  quotes: QuoteLimitsSource;
  events: TermsEventPublisher;
  jobs: TermJobIds;
  clock: TermClock;
}>;
