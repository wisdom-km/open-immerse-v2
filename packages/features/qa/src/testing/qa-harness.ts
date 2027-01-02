import type { BudgetRefusal, EgressDecision } from "@oi/contracts";

import { createAsk } from "../application/use-cases/ask.js";
import { createCancelAsk } from "../application/use-cases/cancel-ask.js";
import { createGetSession } from "../application/use-cases/get-session.js";
import { createGetSnapshot } from "../application/use-cases/get-snapshot.js";
import { createListSessions } from "../application/use-cases/list-sessions.js";
import { createQaRuntime } from "../application/qa-runtime.js";
import type { QaUseCaseDeps } from "../application/use-case-deps.js";
import { createFakeBudgetGate, refusingBudget } from "./fake-budget-gate.js";
import {
  createFakeChatProvider,
  type FakeChatScript,
} from "./fake-chat-provider.js";
import {
  createFakeEgress,
  createFixedClock,
  createFixedConfig,
  createMemoryDocuments,
  createRecordingEvents,
  createSequentialIds,
  DOCUMENT_ID,
  sampleBundle,
} from "./fakes.js";
import { createMemoryQaStore } from "./memory-qa-store.js";

export { DOCUMENT_ID, refusingBudget, sampleBundle };

type SetupOptions = {
  script?: FakeChatScript;
  egress?: EgressDecision;
  budgetRefuse?: BudgetRefusal;
  configured?: boolean;
  vision?: boolean;
  unknownVision?: boolean;
  acceptsImages?: boolean;
};

export function setup(options?: SetupOptions) {
  const store = createMemoryQaStore();
  const provider = createFakeChatProvider(scriptOf(options), {
    acceptsImages: options?.acceptsImages ?? options?.vision ?? false,
    streaming: true,
    contextTokens: 8192,
  });
  const budget = createFakeBudgetGate(budgetOptions(options));
  const events = createRecordingEvents();
  const runtime = createQaRuntime();
  const deps: QaUseCaseDeps = {
    store,
    documents: createMemoryDocuments(sampleBundle()),
    config: configOf(options),
    provider,
    budget,
    egress: createFakeEgress(options?.egress ?? "allow"),
    events,
    ids: createSequentialIds(),
    clock: createFixedClock(),
  };
  return {
    store,
    provider,
    budget,
    events,
    deps,
    ask: createAsk(deps, runtime),
    cancelAsk: createCancelAsk(deps, runtime),
    listSessions: createListSessions(deps),
    getSession: createGetSession(deps),
    getSnapshot: createGetSnapshot(deps),
  };
}

function scriptOf(options: SetupOptions | undefined): FakeChatScript {
  return (
    options?.script ?? {
      chunks: ["结论见 ", "[cite page=1 block=b1]Attention[/cite]"],
    }
  );
}

function budgetOptions(options: SetupOptions | undefined) {
  if (options?.budgetRefuse === undefined) {
    return undefined;
  }
  return { refuse: options.budgetRefuse };
}

function configOf(options: SetupOptions | undefined) {
  if (options?.configured === false) {
    return { current: () => undefined };
  }
  return createFixedConfig({
    vendorId: "openai",
    model: "gpt-4.1",
    host: "api.openai.com",
    vision: visionOf(options),
  });
}

function visionOf(options: SetupOptions | undefined): boolean | undefined {
  if (options?.unknownVision === true) {
    return undefined;
  }
  return options?.vision ?? false;
}

export async function waitUntilDone(
  env: ReturnType<typeof setup>,
  sessionId: string,
  messageId: string,
): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const snapshot = await env.getSnapshot({ sessionId, messageId });
    if (snapshot.ok && snapshot.value.done) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  }
  throw new Error("qa stream did not finish");
}
