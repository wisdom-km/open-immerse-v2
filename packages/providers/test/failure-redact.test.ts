import { expect, it } from "vitest";

import { createChatTransport } from "../src/index.js";
import {
  TEST_KEY,
  allowEgress,
  anthropicRecord,
  geminiRecord,
  headerAuthorizer,
  jsonResponse,
  memoryBudget,
  memoryImages,
  mockFetch,
  openaiRecord,
  reservation,
  textRequest,
} from "../src/testing/fixtures.js";

it("omits an echoed openai-chat key from vendorCode and requestId", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(
      500,
      { error: { message: `echo ${TEST_KEY}`, code: TEST_KEY } },
      { "x-request-id": TEST_KEY, "request-id": TEST_KEY },
    ),
  );
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]?.ok).toBe(false);
  expect(JSON.stringify(chunks[0])).not.toContain(TEST_KEY);
});

it("omits an echoed anthropic-messages key from vendorCode and requestId", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(
      500,
      { error: { message: `echo ${TEST_KEY}`, type: TEST_KEY } },
      { "request-id": TEST_KEY, "x-request-id": TEST_KEY },
    ),
  );
  const chat = createChatTransport({
    record: anthropicRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]?.ok).toBe(false);
  expect(JSON.stringify(chunks[0])).not.toContain(TEST_KEY);
});

it("omits an echoed gemini-generate-content key from vendorCode and requestId", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(
      500,
      { error: { message: `echo ${TEST_KEY}`, status: TEST_KEY } },
      { "x-request-id": TEST_KEY },
    ),
  );
  const chat = createChatTransport({
    record: geminiRecord(),
    authorizer: headerAuthorizer({ "x-goog-api-key": TEST_KEY }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "multimodal",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]?.ok).toBe(false);
  expect(JSON.stringify(chunks[0])).not.toContain(TEST_KEY);
});
