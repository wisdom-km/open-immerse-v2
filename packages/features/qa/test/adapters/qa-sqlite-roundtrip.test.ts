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
  createFixedConfig,
  createMemoryDocuments,
  DOCUMENT_ID,
  sampleBundle,
  type FakeChatScript,
} from "../../src/testing/index.js";

const context = {
  kind: "text" as const,
  text: "Attention is all you need.",
  captions: [],
};

it("reads a streaming snapshot before the first token", async () => {
  await withMain({ chunks: [], hangUntilAbort: true }, async (main) => {
    const started = await ask(main);
    const snapshot = await main.getSnapshot({
      sessionId: started.sessionId,
      messageId: started.messageId,
    });
    expect(snapshot.ok).toBe(true);
    if (!snapshot.ok) {
      return;
    }
    expect(snapshot.value.status).toBe("streaming");
    expect(snapshot.value.done).toBe(false);
    const session = await main.getSession(started.sessionId);
    expect(session.ok).toBe(true);
    if (!session.ok) {
      return;
    }
    expect(
      session.value.messages.some((message) => message.role === "assistant"),
    ).toBe(true);
    await main.cancelAsk(started.jobId);
    await waitUntilDone(main, started.sessionId, started.messageId);
  });
});

it("cancels before the first token and records cancelled on the job", async () => {
  await withMain(
    { chunks: [], hangUntilAbort: true },
    async (main, storage) => {
      const started = await ask(main);
      const cancelled = await main.cancelAsk(started.jobId);
      expect(cancelled.ok).toBe(true);
      await waitUntilDone(main, started.sessionId, started.messageId);
      const snapshot = await main.getSnapshot({
        sessionId: started.sessionId,
        messageId: started.messageId,
      });
      expect(snapshot.ok && snapshot.value.status).toBe("cancelled");
      const session = await main.getSession(started.sessionId);
      expect(session.ok).toBe(true);
      if (!session.ok) {
        return;
      }
      const assistant = session.value.messages.find(
        (message) => message.role === "assistant",
      );
      expect(assistant?.status).toBe("cancelled");
      expect(assistant?.markdown).toBe("");
      expect(jobStatus(storage, started.jobId)).toBe("cancelled");
    },
  );
});

it("fails before the first token and records failed on the job", async () => {
  await withMain(
    {
      chunks: [],
      fail: { kind: "service_failed", retryable: false },
    },
    async (main, storage) => {
      const started = await ask(main);
      await waitUntilDone(main, started.sessionId, started.messageId);
      const snapshot = await main.getSnapshot({
        sessionId: started.sessionId,
        messageId: started.messageId,
      });
      expect(snapshot.ok && snapshot.value.status).toBe("failed");
      expect(snapshot.ok && snapshot.value.error?.code).toBe("service_failed");
      const session = await main.getSession(started.sessionId);
      expect(session.ok).toBe(true);
      if (!session.ok) {
        return;
      }
      const assistant = session.value.messages.find(
        (message) => message.role === "assistant",
      );
      expect(assistant?.status).toBe("failed");
      expect(assistant?.markdown).toBe("");
      expect(jobStatus(storage, started.jobId)).toBe("failed");
    },
  );
});

it("keeps earlier sessions after reopening the same SQLite file", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-qa-reopen-"));
  try {
    const firstStorage = openQa(root);
    const first = openMain(firstStorage, {
      chunks: ["第一次回答"],
    });
    const firstAsk = await ask(first);
    await waitUntilDone(first, firstAsk.sessionId, firstAsk.messageId);
    firstStorage.close();

    const secondStorage = openQa(root);
    const second = openMain(secondStorage, {
      chunks: ["第二次回答"],
    });
    const secondAsk = await ask(second);
    await waitUntilDone(second, secondAsk.sessionId, secondAsk.messageId);

    expect(secondAsk.sessionId).not.toBe(firstAsk.sessionId);
    expect(secondAsk.messageId).not.toBe(firstAsk.messageId);
    const listed = await second.listSessions(DOCUMENT_ID);
    expect(listed.ok && listed.value).toHaveLength(2);
    const oldSession = await second.getSession(firstAsk.sessionId);
    const newSession = await second.getSession(secondAsk.sessionId);
    expect(oldSession.ok).toBe(true);
    expect(newSession.ok).toBe(true);
    if (!oldSession.ok || !newSession.ok) {
      return;
    }
    expect(
      oldSession.value.messages.some(
        (message) => message.markdown === "第一次回答",
      ),
    ).toBe(true);
    expect(
      newSession.value.messages.some(
        (message) => message.markdown === "第二次回答",
      ),
    ).toBe(true);
    secondStorage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

async function withMain(
  script: FakeChatScript,
  run: (
    main: ReturnType<typeof createQaMain>,
    storage: ReturnType<typeof openQa>,
  ) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "oitest-qa-main-"));
  try {
    const storage = openQa(root);
    const main = openMain(storage, script);
    await run(main, storage);
    storage.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function openMain(storage: ReturnType<typeof openQa>, script: FakeChatScript) {
  return createQaMain({
    storage,
    documents: createMemoryDocuments(sampleBundle()),
    config: createFixedConfig(),
    provider: createFakeChatProvider(script),
    budget: createFakeBudgetGate(),
    egress: createFakeEgress("allow"),
  });
}

async function ask(main: ReturnType<typeof createQaMain>) {
  const started = await main.ask({
    documentId: DOCUMENT_ID as never,
    question: "这篇在讲什么？",
    context,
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

function jobStatus(storage: ReturnType<typeof openQa>, jobId: string): unknown {
  return storage.query("SELECT status FROM qa_jobs WHERE job_id = ?", [
    jobId,
  ])?.["status"];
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
