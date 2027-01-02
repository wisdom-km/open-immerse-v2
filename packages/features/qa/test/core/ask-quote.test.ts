import { expect, it } from "vitest";

import {
  DOCUMENT_ID,
  REVISION_ID,
  setup,
  waitUntilDone,
} from "../../src/testing/index.js";

const selected = "scaled dot-product attention";

const context = {
  kind: "text" as const,
  text: selected,
  captions: [],
};

it("includes 引文 and the selected sentence in the model request when qa.ask carries quote", async () => {
  const env = setup();
  const started = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "这句话是什么意思？",
    quote: {
      documentId: DOCUMENT_ID as never,
      revisionId: REVISION_ID as never,
      page: 1,
      blockId: null,
      quote: { exact: selected },
      bbox: null,
      sourceTextHash: null,
    },
    context,
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    return;
  }
  await waitUntilDone(env, started.value.sessionId, started.value.messageId);
  const question = env.provider.calls[0]?.question ?? "";
  const hasQuote = question.includes("引文") && question.includes(selected);
  expect(hasQuote).toBe(true);
  expect(question).toContain(`引文：${selected}`);
});

it("includes 引文 from context text when qa.ask omits quote", async () => {
  const env = setup();
  const started = await env.ask({
    documentId: DOCUMENT_ID as never,
    question: "这句话是什么意思？",
    context,
  });
  expect(started.ok).toBe(true);
  if (!started.ok) {
    return;
  }
  await waitUntilDone(env, started.value.sessionId, started.value.messageId);
  const question = env.provider.calls[0]?.question ?? "";
  const hasQuote = question.includes("引文") && question.includes(selected);
  expect(hasQuote).toBe(true);
});
