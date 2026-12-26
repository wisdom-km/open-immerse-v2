import { expect, it } from "vitest";

import {
  createMemoryPageImages,
  resolveProviderTransport,
} from "../../src/main/provider-transport-wiring.js";
import {
  TEST_SECRET,
  allowEgress,
  createFakeBudget,
  createFakeChatTransport,
  denyEgress,
  mockFetch,
  openaiBinding,
  openaiChat,
} from "./provider-fakes.js";

it("returns unconfigured and sends zero requests when binding is missing", () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const resolved = resolveProviderTransport({
    binding: null,
    readSecret: () => TEST_SECRET,
    egress: allowEgress(),
    budget: createFakeBudget(),
    images: createMemoryPageImages(),
    capability: "multimodal",
    createTransport: createFakeChatTransport,
    fetch: mocked.fetch,
  });
  expect(resolved).toEqual({ status: "unconfigured" });
  expect(mocked.calls).toHaveLength(0);
});

it("returns unconfigured when the stored credential slot has no secret", () => {
  const resolved = resolveProviderTransport({
    binding: openaiBinding(),
    readSecret: () => undefined,
    egress: allowEgress(),
    budget: createFakeBudget(),
    images: createMemoryPageImages(),
    capability: "multimodal",
    createTransport: createFakeChatTransport,
  });
  expect(resolved.status).toBe("unconfigured");
});

it("sends a chat request through ChatTransport when configured", async () => {
  const mocked = mockFetch(() => openaiChat("你好"));
  const budget = createFakeBudget();
  const resolved = resolveProviderTransport({
    binding: openaiBinding(),
    readSecret: (slot) => (slot === "ai_multimodal" ? TEST_SECRET : undefined),
    egress: allowEgress(),
    budget,
    images: createMemoryPageImages(),
    capability: "translation",
    createTransport: createFakeChatTransport,
    fetch: mocked.fetch,
    timeoutMs: 1000,
  });
  expect(resolved.status).toBe("ready");
  if (resolved.status !== "ready") {
    return;
  }
  const reserved = await budget.reserve({
    vendorId: "openai",
    capability: "translation",
    jobId: "job-1" as never,
    requests: 1,
    pages: 0,
    tokens: 0,
  });
  expect(reserved.ok).toBe(true);
  if (!reserved.ok) {
    return;
  }
  const chunks = [];
  for await (const chunk of resolved.transport.send(
    {
      messages: [{ role: "user", parts: [{ type: "text", text: "hello" }] }],
      maxOutputTokens: 16,
      stream: false,
    },
    reserved.value,
  )) {
    chunks.push(chunk);
  }
  expect(mocked.calls).toHaveLength(1);
  expect(chunks[0]).toMatchObject({ ok: true, value: { textDelta: "你好" } });
  expect(budget.settled).toHaveLength(1);
});

it("sends zero requests when egress refuses the host", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const budget = createFakeBudget();
  const resolved = resolveProviderTransport({
    binding: openaiBinding(),
    readSecret: () => TEST_SECRET,
    egress: denyEgress("refused"),
    budget,
    images: createMemoryPageImages(),
    capability: "translation",
    createTransport: createFakeChatTransport,
    fetch: mocked.fetch,
    timeoutMs: 1000,
  });
  expect(resolved.status).toBe("ready");
  if (resolved.status !== "ready") {
    return;
  }
  const reserved = await budget.reserve({
    vendorId: "openai",
    capability: "translation",
    jobId: "job-1" as never,
    requests: 1,
    pages: 0,
    tokens: 0,
  });
  if (!reserved.ok) {
    return;
  }
  for await (const chunk of resolved.transport.send(
    {
      messages: [{ role: "user", parts: [{ type: "text", text: "hello" }] }],
      maxOutputTokens: 16,
      stream: false,
    },
    reserved.value,
  )) {
    expect(chunk.ok).toBe(false);
  }
  expect(mocked.calls).toHaveLength(0);
  expect(budget.released).toEqual([reserved.value.id]);
});
