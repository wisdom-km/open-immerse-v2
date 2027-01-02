import { expect, it } from "vitest";

import {
  DOCUMENT_ID,
  refusingBudget,
  setup,
  waitUntilDone,
} from "../../src/testing/index.js";

const context = {
  kind: "text" as const,
  text: "Attention is all you need.",
  captions: [],
};

it("AC-06 AC-61 AC-64 send zero requests when egress is refused", async () => {
  const env = setup({ egress: "refused" });
  const result = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "这篇在讲什么？",
    context,
  });
  expect(result).toEqual({ ok: false, error: { code: "egress_refused" } });
  expect(env.provider.calls).toHaveLength(0);
  expect(env.budget.reserves).toHaveLength(0);
});

it("AC-61 returns consent_required and sends zero requests when egress asks", async () => {
  const env = setup({ egress: "ask" });
  const result = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "这篇在讲什么？",
    context,
  });
  expect(result).toEqual({ ok: false, error: { code: "consent_required" } });
  expect(env.provider.calls).toHaveLength(0);
});

it("AC-06 sends zero requests and does not keep a reservation when budget is exhausted", async () => {
  const env = setup({ budgetRefuse: refusingBudget() });
  const result = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "这篇在讲什么？",
    context,
  });
  expect(result).toEqual({ ok: false, error: { code: "budget_exhausted" } });
  expect(env.provider.calls).toHaveLength(0);
  expect(env.budget.released).toHaveLength(0);
});

it("returns provider_not_configured with zero requests", async () => {
  const env = setup({ configured: false });
  const result = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "这篇在讲什么？",
    context,
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "provider_not_configured" },
  });
  expect(env.provider.calls).toHaveLength(0);
});

it("AC-62 treats unknown vision as text-only even if the provider accepts images", async () => {
  const env = setup({ unknownVision: true, acceptsImages: true });
  const started = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "图里是什么？",
    context,
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    return;
  }
  await waitUntilDone(env, started.value.sessionId, started.value.messageId);
  expect(env.provider.calls[0]?.context.kind).toBe("text");
  expect(env.provider.calls[0]?.context).not.toHaveProperty("crops");
});

it("AC-62 omits image crops for a text-only model", async () => {
  const env = setup({ vision: false, acceptsImages: false });
  const started = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "图里是什么？",
    context,
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    return;
  }
  await waitUntilDone(env, started.value.sessionId, started.value.messageId);
  expect(env.provider.calls[0]?.context.kind).toBe("text");
  expect(env.provider.calls[0]?.context).not.toHaveProperty("crops");
});

it("AC-15 stores located citations after a completed answer", async () => {
  const env = setup();
  const started = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "结论？",
    context,
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    return;
  }
  await waitUntilDone(env, started.value.sessionId, started.value.messageId);
  const session = await env.getSession(started.value.sessionId);
  expect(session.ok).toBe(true);
  if (!session.ok) {
    return;
  }
  const assistant = session.value.messages.find(
    (message) => message.role === "assistant",
  );
  expect(assistant?.status).toBe("completed");
  expect(assistant?.citations[0]?.status).toBe("located");
  expect(env.budget.settled).toHaveLength(1);
  const snapshot = await env.getSnapshot({
    sessionId: started.value.sessionId,
    messageId: started.value.messageId,
  });
  expect(snapshot.ok).toBe(true);
  if (!snapshot.ok) {
    return;
  }
  expect(snapshot.value.closedBlocks.join("\n")).not.toContain("[cite");
  expect(snapshot.value.closedBlocks.join("\n")).toContain("Attention");
});

it("cancels a streaming answer and records cancelled", async () => {
  const env = setup({
    script: { chunks: [], hangUntilAbort: true },
  });
  const started = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "请慢慢说",
    context,
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    return;
  }
  const cancelled = await env.cancelAsk(started.value.jobId);
  expect(cancelled.ok).toBe(true);
  await waitUntilDone(env, started.value.sessionId, started.value.messageId);
  const snapshot = await env.getSnapshot({
    sessionId: started.value.sessionId,
    messageId: started.value.messageId,
  });
  expect(snapshot.ok && snapshot.value.status).toBe("cancelled");
  expect(env.budget.released.length + env.budget.settled.length).toBe(1);
});
