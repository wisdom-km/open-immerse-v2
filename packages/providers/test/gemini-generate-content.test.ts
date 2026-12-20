import { expect, it } from "vitest";

import { createChatTransport } from "../src/index.js";
import {
  TEST_KEY,
  allowEgress,
  geminiRecord,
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
    record: geminiRecord(),
    authorizer: headerAuthorizer({ "x-goog-api-key": TEST_KEY }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "multimodal",
    fetch: fetchImpl,
  });
}

it("returns text when gemini generateContent succeeds", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, {
      candidates: [{ content: { parts: [{ text: "你好" }] } }],
      usageMetadata: { promptTokenCount: 2, candidatesTokenCount: 2 },
    }),
  );
  const chat = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({
    ok: true,
    value: { textDelta: "你好", usage: { tokens: 4 } },
  });
  expect(mocked.calls[0]?.url).toBe(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
  );
  expect(mocked.calls[0]?.url).not.toContain("key=");
  expect(mocked.calls[0]?.headers["x-goog-api-key"]).toBe(TEST_KEY);
});

it("sends inlineData for a gemini image part", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, {
      candidates: [{ content: { parts: [{ text: "dot" }] } }],
      usageMetadata: { totalTokenCount: 3 },
    }),
  );
  const chat = transport(mocked.fetch);
  for await (const chunk of chat.send(imageRequest(), reservation())) {
    expect(chunk.ok).toBe(true);
  }
  expect(mocked.calls[0]?.body).toContain("inlineData");
  expect(mocked.calls[0]?.body).toContain("image/png");
});

it("maps Gemini 401 to auth", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(401, { error: { status: "UNAUTHENTICATED", code: 401 } }),
  );
  const chat = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({
    ok: false,
    error: { kind: "auth", httpStatus: 401 },
  });
});

it("streams gemini alt=sse chunks", async () => {
  const mocked = mockFetch(() =>
    sseResponse(
      [
        'data: {"candidates":[{"content":{"parts":[{"text":"A"}]}}]}',
        'data: {"candidates":[{"content":{"parts":[{"text":"B"}]}}],"usageMetadata":{"totalTokenCount":5}}',
        "",
      ].join("\n"),
    ),
  );
  const chat = transport(mocked.fetch);
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(mocked.calls[0]?.url).toContain(":streamGenerateContent?alt=sse");
  expect(
    chunks.map((chunk) => (chunk.ok ? chunk.value.textDelta : "err")),
  ).toEqual(["A", "B", ""]);
  expect(chunks.at(-1)).toMatchObject({
    ok: true,
    value: { done: true, usage: { tokens: 5 } },
  });
});
