import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { openAppStorage, readSliceMigrations } from "@oi/platform-node";
import { expect, it } from "vitest";

import {
  createQaMain,
  qaMigrationsDirectory,
} from "../../src/adapters/index.js";
import {
  createFakeBudgetGate,
  createFakeChatProvider,
  createFakeEgress,
  createFixedClock,
  createFixedConfig,
  createMemoryDocuments,
  DOCUMENT_ID,
  sampleBundle,
} from "../../src/testing/index.js";

const context = {
  kind: "text" as const,
  text: "Attention is all you need.",
  captions: [],
};

it("keeps user then assistant order when random ids share one timestamp", async () => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await assertStableOrder(attempt);
  }
});

async function assertStableOrder(attempt: number): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-qa-order-"));
  try {
    const storage = openQa(root);
    const provider = createFakeChatProvider({
      chunks: [`答${String(attempt)}`],
    });
    const main = createQaMain({
      storage,
      documents: createMemoryDocuments(sampleBundle()),
      config: createFixedConfig(),
      provider,
      budget: createFakeBudgetGate(),
      egress: createFakeEgress("allow"),
      clock: createFixedClock(),
    });
    const first = await ask(main, "首问");
    await waitUntilDone(main, first.sessionId, first.messageId);
    const second = await ask(main, "追问一", first.sessionId);
    await waitUntilDone(main, second.sessionId, second.messageId);
    const third = await ask(main, "追问二", first.sessionId);
    await waitUntilDone(main, third.sessionId, third.messageId);

    const session = await main.getSession(first.sessionId);
    expect(session.ok).toBe(true);
    if (!session.ok) {
      return;
    }
    expect(session.value.messages.map((message) => message.role)).toEqual([
      "user",
      "assistant",
      "user",
      "assistant",
      "user",
      "assistant",
    ]);
    expect(session.value.messages.map((message) => message.markdown)).toEqual([
      "首问",
      `答${String(attempt)}`,
      "追问一",
      `答${String(attempt)}`,
      "追问二",
      `答${String(attempt)}`,
    ]);
    expect(provider.calls[0]?.history).toEqual([]);
    expect(provider.calls[1]?.history).toEqual([
      { role: "user", markdown: "首问" },
      { role: "assistant", markdown: `答${String(attempt)}` },
    ]);
    expect(provider.calls[2]?.history).toEqual([
      { role: "user", markdown: "首问" },
      { role: "assistant", markdown: `答${String(attempt)}` },
      { role: "user", markdown: "追问一" },
      { role: "assistant", markdown: `答${String(attempt)}` },
    ]);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

async function ask(
  main: ReturnType<typeof createQaMain>,
  question: string,
  sessionId?: string,
) {
  const started = await main.ask({
    documentId: DOCUMENT_ID as never,
    question,
    context,
    ...(sessionId === undefined ? {} : { sessionId: sessionId as never }),
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    throw new Error(started.error.code);
  }
  return started.value;
}

async function waitUntilDone(
  main: ReturnType<typeof createQaMain>,
  sessionId: string,
  messageId: string,
): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const snapshot = await main.getSnapshot({ sessionId, messageId });
    if (snapshot.ok && snapshot.value.done) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  }
  throw new Error("qa stream did not finish");
}

function openQa(root: string) {
  const migrations = readSliceMigrations("qa", qaMigrationsDirectory());
  if (!migrations.ok) {
    throw new Error(migrations.error.code);
  }
  const opened = openAppStorage({
    dataRoot: root,
    clock: { nowMs: () => 1_700_000_000_000 },
    migrations: migrations.value,
  });
  if (!opened.ok) {
    throw new Error(opened.error.code);
  }
  return opened.value;
}
