import { expect, it } from "vitest";

import { createChatTransport } from "../src/index.js";
import {
  TEST_KEY,
  allowEgress,
  anthropicRecord,
  headerAuthorizer,
  imageRequest,
  jsonResponse,
  memoryBudget,
  memoryImages,
  mockFetch,
  reservation,
  sseResponse,
  textRequest,
} from "../src/testing/fixtures.js";
import { readFixtureText } from "../src/testing/load-fixture.js";

function transport(fetchImpl: ReturnType<typeof mockFetch>["fetch"]) {
  return createChatTransport({
    record: anthropicRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: fetchImpl,
  });
}

it("returns text when anthropic-messages succeeds", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(
      200,
      {
        content: [{ type: "text", text: "你好" }],
        usage: { input_tokens: 2, output_tokens: 3 },
      },
      { "request-id": "req_1" },
    ),
  );
  const chat = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({
    ok: true,
    value: { textDelta: "你好", usage: { tokens: 5 } },
  });
  expect(mocked.calls[0]?.url).toBe("https://api.anthropic.com/v1/messages");
  expect(mocked.calls[0]?.headers["anthropic-version"]).toBe("2026-10-21");
  expect(mocked.calls[0]?.url).not.toContain("key=");
});

it("sends a base64 image block for anthropic vision input", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, {
      content: [{ type: "text", text: "dot" }],
      usage: { input_tokens: 1, output_tokens: 1 },
    }),
  );
  const chat = transport(mocked.fetch);
  for await (const chunk of chat.send(imageRequest(), reservation())) {
    expect(chunk.ok).toBe(true);
  }
  expect(mocked.calls[0]?.body).toContain('"type":"base64"');
  expect(mocked.calls[0]?.body).toContain('"media_type":"image/png"');
});

it("maps 413 request_too_large to too_large", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(413, { error: { type: "request_too_large" } }),
  );
  const chat = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({
    ok: false,
    error: { kind: "too_large", vendorCode: "request_too_large" },
  });
});

it("AC-64 ⑦ accumulates anthropic stream usage from message_start and message_delta", async () => {
  const budget = memoryBudget();
  const mocked = mockFetch(() =>
    sseResponse(readFixtureText("anthropic", "messages-stream.sse")),
  );
  const chat = createChatTransport({
    record: anthropicRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget,
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({ ok: true, value: { textDelta: "Hi" } });
  expect(chunks.at(-1)).toMatchObject({
    ok: true,
    value: {
      done: true,
      usage: { requests: 1, pages: "unknown", tokens: 16 },
    },
  });
  expect(budget.settledUsage).toEqual([
    { requests: 1, pages: "unknown", tokens: 16 },
  ]);
});

it("AC-64 ⑦ records unknown usage when anthropic stream omits token fields", async () => {
  const budget = memoryBudget();
  const mocked = mockFetch(() =>
    sseResponse(
      readFixtureText("anthropic", "messages-stream-missing-usage.sse"),
    ),
  );
  const chat = createChatTransport({
    record: anthropicRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget,
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks.at(-1)).toMatchObject({
    ok: true,
    value: {
      done: true,
      usage: { requests: 1, pages: "unknown", tokens: "unknown" },
    },
  });
  expect(budget.settledUsage[0]?.tokens).toBe("unknown");
});
