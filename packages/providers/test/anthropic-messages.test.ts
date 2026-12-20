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

it("streams anthropic content_block_delta events", async () => {
  const mocked = mockFetch(() =>
    sseResponse(
      [
        "event: content_block_delta",
        'data: {"delta":{"type":"text_delta","text":"Hi"}}',
        "",
        "event: message_delta",
        'data: {"usage":{"output_tokens":1}}',
        "",
        "event: message_stop",
        "data: {}",
        "",
      ].join("\n"),
    ),
  );
  const chat = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({ ok: true, value: { textDelta: "Hi" } });
  expect(chunks.at(-1)).toMatchObject({ ok: true, value: { done: true } });
});
