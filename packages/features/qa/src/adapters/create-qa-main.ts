import type { BudgetGate, EgressCheck } from "@oi/contracts";
import type { AppStorage } from "@oi/platform-node";

import { createAsk } from "../application/use-cases/ask.js";
import { createCancelAsk } from "../application/use-cases/cancel-ask.js";
import { createGetSession } from "../application/use-cases/get-session.js";
import { createGetSnapshot } from "../application/use-cases/get-snapshot.js";
import { createListSessions } from "../application/use-cases/list-sessions.js";
import { createQaRuntime } from "../application/qa-runtime.js";
import type { ChatProvider } from "../application/ports/chat-provider.js";
import type { QaConfigSource } from "../application/ports/qa-config.js";
import type { QaDocumentSource } from "../application/ports/qa-document.js";
import type { QaEventPublisher } from "../application/ports/qa-events.js";
import { renderClosedBlocks } from "../application/snapshot.js";
import type { QaUseCaseDeps } from "../application/use-case-deps.js";
import { applyQaMigrations } from "./apply-qa-migrations.js";
import { createSequentialQaIds } from "./sequential-ids.js";
import { createSqliteQaStore } from "./sqlite-qa-store.js";
import { createSystemQaClock } from "./system-clock.js";

export type QaMainDeps = Readonly<{
  storage: AppStorage;
  documents: QaDocumentSource;
  config: QaConfigSource;
  provider: ChatProvider;
  budget: BudgetGate;
  egress: EgressCheck;
  events?: QaEventPublisher;
  clock?: QaUseCaseDeps["clock"];
  ids?: QaUseCaseDeps["ids"];
}>;

export function createQaMain(deps: QaMainDeps) {
  applyQaMigrations(deps.storage);
  const runtime = createQaRuntime();
  const useCases: QaUseCaseDeps = {
    store: createSqliteQaStore(deps.storage),
    documents: deps.documents,
    config: deps.config,
    provider: deps.provider,
    budget: deps.budget,
    egress: deps.egress,
    events: deps.events ?? silentEvents(),
    ids: deps.ids ?? createSequentialQaIds(),
    clock: deps.clock ?? createSystemQaClock(),
  };
  return {
    ask: createAsk(useCases, runtime),
    cancelAsk: createCancelAsk(useCases, runtime),
    listSessions: createListSessions(useCases),
    getSession: createGetSession(useCases),
    getSnapshot: createGetSnapshot(useCases),
    renderClosedBlocks,
  };
}

function silentEvents(): QaEventPublisher {
  return {
    publish() {
      return;
    },
  };
}
