import { expect, it } from "vitest";

import { createChatTransport } from "../src/index.js";
import {
  TEST_KEY,
  allowEgress,
  headerAuthorizer,
  imageRequest,
  jsonResponse,
  memoryBudget,
  memoryImages,
  mockFetch,
  openaiRecord,
  reservation,
  sseResponse,
  textRequest,
} from "../src/testing/fixtures.js";

function transport(
  fetchImpl: ReturnType<typeof mockFetch>["fetch"],
  record = openaiRecord(),
) {
  const budget = memoryBudget();
  return {
    budget,
    chat: createChatTransport({
      record,
      authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
      egress: allowEgress(),
      budget,
      images: memoryImages(),
      timeoutMs: 1000,
      capability: "translation",
      fetch: fetchImpl,
    }),
  };
}

it("returns text and token usage when openai-chat succeeds", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, {
      choices: [{ message: { content: "你好" } }],
      usage: { total_tokens: 9 },
    }),
  );
  const { chat, budget } = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks).toEqual([
    {
      ok: true,
      value: {
        textDelta: "你好",
        done: true,
        usage: { requests: 1, pages: "unknown", tokens: 9 },
      },
    },
  ]);
  expect(budget.settled).toEqual(["res_test"]);
  expect(mocked.calls).toHaveLength(1);
  expect(mocked.calls[0]?.url).toBe(
    "https://api.openai.com/v1/chat/completions",
  );
  expect(mocked.calls[0]?.url).not.toContain(TEST_KEY);
  expect(mocked.calls[0]?.headers["authorization"]).toBe(`Bearer ${TEST_KEY}`);
});

it("sends a data URI image when the request contains an image part", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, {
      choices: [{ message: { content: "dot" } }],
      usage: { prompt_tokens: 3, completion_tokens: 1 },
    }),
  );
  const { chat } = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(imageRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]?.ok).toBe(true);
  const body = JSON.parse(mocked.calls[0]?.body ?? "{}") as {
    messages: Array<{ content: unknown }>;
  };
  expect(JSON.stringify(body)).toContain("data:image/png;base64,");
});

it("maps 429 to rate_limited and reads retry-after", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(
      429,
      { error: { code: "rate_limit_exceeded" } },
      { "retry-after": "2" },
    ),
  );
  const { chat } = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({
    ok: false,
    error: { kind: "rate_limited", retryAfterMs: 2000, httpStatus: 429 },
  });
});

it("maps 503 to service_failed", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(503, { error: { message: "x" } }),
  );
  const { chat } = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({
    ok: false,
    error: { kind: "service_failed", httpStatus: 503 },
  });
});

it("streams openai-chat deltas and records usage before done", async () => {
  const mocked = mockFetch(() =>
    sseResponse(
      [
        'data: {"choices":[{"delta":{"content":"你"}}]}',
        'data: {"choices":[{"delta":{"content":"好"}}]}',
        'data: {"choices":[],"usage":{"total_tokens":4}}',
        "data: [DONE]",
        "",
      ].join("\n"),
    ),
  );
  const { chat } = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(
    chunks.map((chunk) => (chunk.ok ? chunk.value.textDelta : "err")),
  ).toEqual(["你", "好", ""]);
  const last = chunks[2];
  expect(last?.ok && last.value.usage?.tokens).toBe(4);
});

it("returns one complete chunk when streaming is false on the model", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, {
      choices: [{ message: { content: "block" } }],
      usage: { total_tokens: 2 },
    }),
  );
  const { chat } = transport(
    mocked.fetch,
    openaiRecord({
      capabilities: {
        chat: true,
        vision: true,
        ocr: false,
        scoring: false,
        streaming: false,
      },
    }),
  );
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks).toHaveLength(1);
  expect(chunks[0]).toMatchObject({
    ok: true,
    value: { textDelta: "block", done: true },
  });
  const body = JSON.parse(mocked.calls[0]?.body ?? "{}") as { stream: boolean };
  expect(body.stream).toBe(false);
});

it("sends zero requests when vision is false and the request has an image", async () => {
  const mocked = mockFetch(() => jsonResponse(200, {}));
  const { chat, budget } = transport(
    mocked.fetch,
    openaiRecord({
      capabilities: {
        chat: true,
        vision: false,
        ocr: false,
        scoring: false,
        streaming: true,
      },
    }),
  );
  const chunks = [];
  for await (const chunk of chat.send(imageRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(mocked.calls).toHaveLength(0);
  expect(budget.released).toEqual(["res_test"]);
  expect(chunks[0]).toMatchObject({
    ok: false,
    error: { kind: "invalid_request" },
  });
});
