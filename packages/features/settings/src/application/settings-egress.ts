import type { EgressCheck } from "@oi/contracts";

import { createEgressSession } from "./egress-session.js";
import type { EgressCatalog } from "./ports/egress-catalog.js";
import type {
  AnsweredClock,
  EgressEvents,
  RequestIds,
} from "./ports/egress-events.js";
import type { EgressStore } from "./ports/egress-store.js";
import {
  createAnswerEgressConsent,
  type AnswerEgressConsent,
} from "./use-cases/answer-egress-consent.js";
import { createCheckEgress } from "./use-cases/check-egress.js";
import {
  createGetEgressPromptEnabled,
  createSetEgressPromptEnabled,
  type SetEgressPromptEnabled,
} from "./use-cases/set-egress-prompt.js";
import {
  createListEgressDestinations,
  type ListEgressDestinations,
} from "./use-cases/list-egress-destinations.js";
import {
  createWithdrawEgressConsent,
  type WithdrawEgressConsent,
} from "./use-cases/withdraw-egress-consent.js";

export type SettingsEgress = {
  readonly check: EgressCheck;
  readonly answer: AnswerEgressConsent;
  readonly withdraw: WithdrawEgressConsent;
  readonly setPrompt: SetEgressPromptEnabled;
  readonly promptEnabled: () => boolean;
  readonly list: ListEgressDestinations;
};

export type SettingsEgressDeps = {
  readonly store: EgressStore;
  readonly catalog: EgressCatalog;
  readonly events: EgressEvents;
  readonly ids: RequestIds;
  readonly clock: AnsweredClock;
};

export function createSettingsEgress(deps: SettingsEgressDeps): SettingsEgress {
  const session = createEgressSession();
  return {
    check: createCheckEgress({ ...deps, session }),
    answer: createAnswerEgressConsent({
      store: deps.store,
      session,
      clock: deps.clock,
    }),
    withdraw: createWithdrawEgressConsent({ store: deps.store }),
    setPrompt: createSetEgressPromptEnabled({ store: deps.store }),
    promptEnabled: createGetEgressPromptEnabled({ store: deps.store }),
    list: createListEgressDestinations({
      store: deps.store,
      catalog: deps.catalog,
    }),
  };
}
