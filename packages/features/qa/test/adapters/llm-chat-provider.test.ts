import type { ChatRequest, Reservation } from "@oi/contracts";
import { parseReservationId } from "@oi/contracts";
import { expect, it } from "vitest";

import { createLlmChatProvider } from "../../src/adapters/llm-chat-provider.js";

it("AC-62 sends no image parts when vision is off", async () => {
  const sent: ChatRequest[] = [];
  const provider = createLlmChatProvider({
    vision: false,
    transport: {
      async *send(request) {
        await Promise.resolve();
        sent.push(request);
        yield { ok: true, value: { textDelta: "ok", done: true } };
      },
    },
  });
  const chunks = [];
  for await (const chunk of provider.ask({
    question: "图？",
    context: {
      kind: "text",
      text: "正文",
      captions: ["图 1（区域 fig-1，图像未提供给模型）"],
    },
    history: [],
    reservation: reservation(),
  })) {
    chunks.push(chunk);
  }
  expect(chunks[0]?.ok).toBe(true);
  const parts = sent[0]?.messages.at(-1)?.parts ?? [];
  expect(parts.every((part) => part.type === "text")).toBe(true);
});

it("AC-62 sends crop asset ids when vision is on", async () => {
  const sent: ChatRequest[] = [];
  const provider = createLlmChatProvider({
    vision: true,
    transport: {
      async *send(request) {
        await Promise.resolve();
        sent.push(request);
        yield { ok: true, value: { textDelta: "ok", done: true } };
      },
    },
  });
  for await (const chunk of provider.ask({
    question: "图？",
    context: {
      kind: "text_and_crops",
      text: "正文",
      captions: ["图 1"],
      crops: [
        { assetId: "asset-1" as never, page: 1, blockId: "fig-1" as never },
      ],
    },
    history: [],
    reservation: reservation(),
  })) {
    expect(chunk.ok).toBe(true);
  }
  const parts = sent[0]?.messages.at(-1)?.parts ?? [];
  expect(parts.some((part) => part.type === "image")).toBe(true);
});

function reservation(): Reservation {
  const parsed = parseReservationId("res-1");
  if (!parsed.ok) {
    throw new Error("reservation");
  }
  return { id: parsed.value };
}
