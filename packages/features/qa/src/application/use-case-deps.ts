import type { BudgetGate, EgressCheck } from "@oi/contracts";

import type { ChatProvider } from "./ports/chat-provider.js";
import type { QaClock } from "./ports/qa-clock.js";
import type { QaConfigSource } from "./ports/qa-config.js";
import type { QaDocumentSource } from "./ports/qa-document.js";
import type { QaEventPublisher } from "./ports/qa-events.js";
import type { QaIds } from "./ports/qa-ids.js";
import type { QaStore } from "./ports/qa-store.js";

export type QaUseCaseDeps = Readonly<{
  store: QaStore;
  documents: QaDocumentSource;
  config: QaConfigSource;
  provider: ChatProvider;
  budget: BudgetGate;
  egress: EgressCheck;
  events: QaEventPublisher;
  ids: QaIds;
  clock: QaClock;
}>;
