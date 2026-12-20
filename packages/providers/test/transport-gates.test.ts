import { expect, it } from "vitest";

import { createChatTransport, createOcrTransport } from "../src/index.js";
import {
  TEST_KEY,
  allowEgress,
  assetId,
  cancellableHangingSseFetch,
  denyEgress,
  hangingFetch,
  hangingSseFetch,
  headerAuthorizer,
  jsonResponse,
  memoryBudget,
  memoryImages,
  mockFetch,
  openaiRecord,
  rejectingAuthorizer,
  reservation,
  textRequest,
} from "../src/testing/fixtures.js";

it("sends zero requests when the baseUrl host is not allowed", async () => {
  const mocked = mockFetch(() => jsonResponse(200, {}));
  const budget = memoryBudget();
  const chat = createChatTransport({
    record: openaiRecord({
      baseUrl: "https://evil.example/v1",
      allowedHosts: ["api.openai.com"],
    }),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget,
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(mocked.calls).toHaveLength(0);
  expect(budget.released).toEqual(["res_test"]);
  expect(chunks[0]).toMatchObject({ ok: false });
});

it("sends zero requests when EgressCheck returns refused", async () => {
  const mocked = mockFetch(() => jsonResponse(200, {}));
  const budget = memoryBudget();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: denyEgress("refused"),
    budget,
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  for await (const chunk of chat.send(textRequest(), reservation())) {
    expect(chunk.ok).toBe(false);
  }
  expect(mocked.calls).toHaveLength(0);
  expect(budget.released).toEqual(["res_test"]);
});

it("sends zero requests when EgressCheck returns ask", async () => {
  const mocked = mockFetch(() => jsonResponse(200, {}));
  const budget = memoryBudget();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: denyEgress("ask"),
    budget,
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  for await (const chunk of chat.send(textRequest(), reservation())) {
    expect(chunk.ok).toBe(false);
  }
  expect(mocked.calls).toHaveLength(0);
  expect(budget.released).toEqual(["res_test"]);
});

it("sends zero requests when the authorizer reports host_not_allowed", async () => {
  const mocked = mockFetch(() => jsonResponse(200, {}));
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: rejectingAuthorizer("host_not_allowed"),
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
  expect(mocked.calls).toHaveLength(0);
  expect(chunks[0]).toMatchObject({
    ok: false,
    error: { kind: "invalid_request" },
  });
});

it("maps a timeout to timeout and does not retry", async () => {
  const budget = memoryBudget();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget,
    images: memoryImages(),
    timeoutMs: 20,
    capability: "translation",
    fetch: hangingFetch(),
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({ ok: false, error: { kind: "timeout" } });
  expect(budget.settled).toEqual(["res_test"]);
});

it("sets redirect to error when posting a chat request", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, { choices: [{ message: { content: "x" } }] }),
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
  for await (const chunk of chat.send(textRequest(), reservation())) {
    expect(chunk.ok).toBe(true);
  }
  expect(mocked.calls[0]?.redirect).toBe("error");
});

it("maps a mid-stream timeout to timeout", async () => {
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 30,
    capability: "translation",
    fetch: hangingSseFetch(),
  });
  const chunks = [];
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    chunks.push(chunk);
  }
  expect(chunks[0]).toMatchObject({ ok: true, value: { textDelta: "你" } });
  expect(chunks.at(-1)).toMatchObject({
    ok: false,
    error: { kind: "timeout" },
  });
});

it("maps mid-stream AbortSignal cancellation to timeout", async () => {
  const controller = new AbortController();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 5000,
    capability: "translation",
    fetch: hangingSseFetch(),
  });
  const chunks = [];
  for await (const chunk of chat.send(
    textRequest(true),
    reservation(),
    controller.signal,
  )) {
    chunks.push(chunk);
    if (chunk.ok && chunk.value.textDelta === "你") {
      controller.abort();
    }
  }
  expect(chunks.at(-1)).toMatchObject({
    ok: false,
    error: { kind: "timeout" },
  });
});

it("releases the reservation when AbortSignal is already aborted", async () => {
  const controller = new AbortController();
  controller.abort();
  const mocked = mockFetch(() => jsonResponse(200, {}));
  const budget = memoryBudget();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget,
    images: memoryImages(),
    timeoutMs: 1000,
    capability: "translation",
    fetch: mocked.fetch,
  });
  const chunks = [];
  for await (const chunk of chat.send(
    textRequest(),
    reservation(),
    controller.signal,
  )) {
    chunks.push(chunk);
  }
  expect(mocked.calls).toHaveLength(0);
  expect(budget.released).toEqual(["res_test"]);
  expect(budget.settled).toEqual([]);
  expect(chunks[0]).toMatchObject({ ok: false, error: { kind: "timeout" } });
});

it("maps AbortSignal cancellation to timeout", async () => {
  const controller = new AbortController();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget: memoryBudget(),
    images: memoryImages(),
    timeoutMs: 5000,
    capability: "translation",
    fetch: hangingFetch(),
  });
  const pending = (async () => {
    const chunks = [];
    for await (const chunk of chat.send(
      textRequest(),
      reservation(),
      controller.signal,
    )) {
      chunks.push(chunk);
    }
    return chunks;
  })();
  controller.abort();
  const chunks = await pending;
  expect(chunks[0]).toMatchObject({ ok: false, error: { kind: "timeout" } });
});

it("settles the reservation and cancels the body when the caller breaks a stream", async () => {
  const budget = memoryBudget();
  const stream = cancellableHangingSseFetch();
  const chat = createChatTransport({
    record: openaiRecord(),
    authorizer: headerAuthorizer({ authorization: `Bearer ${TEST_KEY}` }),
    egress: allowEgress(),
    budget,
    images: memoryImages(),
    timeoutMs: 5000,
    capability: "translation",
    fetch: stream.fetch,
  });
  for await (const chunk of chat.send(textRequest(true), reservation())) {
    expect(chunk).toMatchObject({ ok: true, value: { textDelta: "你" } });
    break;
  }
  expect(budget.settled).toEqual(["res_test"]);
  expect(budget.released).toEqual([]);
  expect(stream.cancelled()).toBe(true);
});

it("records unknown usage when the vendor omits usage", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(200, { choices: [{ message: { content: "x" } }] }),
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
  expect(chunks[0]).toMatchObject({
    ok: true,
    value: { usage: { tokens: "unknown", pages: "unknown" } },
  });
});

it("does not put the API key in failure objects or URLs", async () => {
  const mocked = mockFetch(() =>
    jsonResponse(401, { error: { message: `bad ${TEST_KEY}` } }),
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
  expect(JSON.stringify(chunks)).not.toContain(TEST_KEY);
  expect(mocked.calls[0]?.url).not.toContain(TEST_KEY);
});

it("returns invalid_request when createOcrTransport is called in this slice", async () => {
  const result = await createOcrTransport().recognize(
    { assetId: assetId() },
    reservation(),
  );
  expect(result).toMatchObject({
    ok: false,
    error: { kind: "invalid_request" },
  });
});
