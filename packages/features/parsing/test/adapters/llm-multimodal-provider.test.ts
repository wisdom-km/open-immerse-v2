import { describe, expect, it } from "vitest";

import type {
  BudgetGate,
  ChatChunk,
  ChatRequest,
  ProviderFailure,
  Reservation,
  ReserveRequest,
} from "@oi/contracts";
import { parseAssetId, parseJobId, parseReservationId } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import {
  createLlmMultimodalProvider,
  type LlmMultimodalProviderDeps,
} from "../../src/adapters/llm-multimodal-provider.js";
import { createRecognizeWholePage } from "../../src/index.js";
import type { PageImage } from "../../src/pure.js";

describe("llm multimodal provider", () => {
  it("sends the page image and parses the model JSON", async () => {
    const sent: ChatRequest[] = [];
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport(sent, '{"page":1,"blocks":[]}'),
      images: { put: () => assetId() },
      budget: fakeBudget(),
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() });
    expect(result).toEqual({ ok: true, value: { page: 1, blocks: [] } });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.messages[1]?.parts[1]).toEqual({
      type: "image",
      assetId: assetId(),
      mediaType: "image/png",
    });
  });

  it("maps a real timeout to retryable network and not cancelled", async () => {
    const provider = createLlmMultimodalProvider({
      transport: timeoutTransport(),
      images: { put: () => assetId() },
      budget: fakeBudget(),
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() });
    expect(result).toEqual({
      ok: false,
      error: { code: "network", retryable: true },
    });
  });

  it("returns cancelled when the caller abort signal is set during a timeout", async () => {
    const signal = { aborted: false };
    const provider = createLlmMultimodalProvider({
      transport: timeoutTransport(() => {
        signal.aborted = true;
      }),
      images: { put: () => assetId() },
      budget: fakeBudget(),
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() }, signal);
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
  });

  it("maps a transport failure to provider_failed", async () => {
    const provider = createLlmMultimodalProvider({
      transport: failingTransport(),
      images: { put: () => assetId() },
      budget: fakeBudget(),
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() });
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.error.code).toBe("provider_failed");
  });

  it("returns cancelled when the abort signal is already set", async () => {
    const sent: ChatRequest[] = [];
    const budget = fakeBudget();
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport(sent, '{"blocks":[]}'),
      images: { put: () => assetId() },
      budget,
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize(
      { pageImage: pageImage() },
      { aborted: true },
    );
    expect(result).toEqual({
      ok: false,
      error: { code: "cancelled", retryable: false },
    });
    expect(sent).toHaveLength(0);
    expect(budget.reserved).toBe(0);
  });

  it("returns budget_exhausted and does not send when reserve is refused", async () => {
    const sent: ChatRequest[] = [];
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport(sent, '{"blocks":[]}'),
      images: { put: () => assetId() },
      budget: refusingBudget(),
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() });
    expect(result).toEqual({
      ok: false,
      error: { code: "budget_exhausted", retryable: false },
    });
    expect(sent).toHaveLength(0);
  });

  it("passes documentId to budget.reserve when the request has one", async () => {
    const budget = fakeBudget();
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport([], '{"page":1,"blocks":[]}'),
      images: { put: () => assetId() },
      budget,
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({
      pageImage: pageImage(),
      documentId: "doc-1",
    });
    expect(result.ok).toBe(true);
    expect(budget.requests).toHaveLength(1);
    expect(budget.requests[0]?.documentId).toBe("doc-1");
  });

  it("passes null documentId to budget.reserve when the request omits it", async () => {
    const budget = fakeBudget();
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport([], '{"page":1,"blocks":[]}'),
      images: { put: () => assetId() },
      budget,
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() });
    expect(result.ok).toBe(true);
    expect(budget.requests).toHaveLength(1);
    expect(budget.requests[0]?.documentId).toBeNull();
  });

  it("passes null documentId to budget.reserve when the request sets it to null", async () => {
    const budget = fakeBudget();
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport([], '{"page":1,"blocks":[]}'),
      images: { put: () => assetId() },
      budget,
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({
      pageImage: pageImage(),
      documentId: null,
    });
    expect(result.ok).toBe(true);
    expect(budget.requests).toHaveLength(1);
    expect(budget.requests[0]?.documentId).toBeNull();
  });

  it("AC-06 refuses a second whole-page recognition when the document cap is reached", async () => {
    const sent: ChatRequest[] = [];
    const budget = documentCappedBudget(1);
    const recognize = createRecognizeWholePage(
      createLlmMultimodalProvider({
        transport: fakeTransport(sent, '{"page":1,"blocks":[]}'),
        images: { put: () => assetId() },
        budget,
        vendorId: "openai",
        capability: "multimodal",
        jobId: jobId(),
      }),
    );
    const first = await recognize({
      pageImage: pageImage(),
      textLayer: { page: 1, textLayer: "none", glyphs: [] },
      documentId: "doc-1",
    });
    expect(first.ok).toBe(true);
    expect(sent).toHaveLength(1);
    const blocked = await recognize({
      pageImage: pageImage(),
      textLayer: { page: 1, textLayer: "none", glyphs: [] },
      documentId: "doc-1",
    });
    expect(blocked).toEqual({
      ok: false,
      error: { code: "budget_exhausted", retryable: false },
    });
    expect(sent).toHaveLength(1);
    const other = await recognize({
      pageImage: pageImage(),
      textLayer: { page: 1, textLayer: "none", glyphs: [] },
      documentId: "doc-2",
    });
    expect(other.ok).toBe(true);
    expect(sent).toHaveLength(2);
  });

  it("does not apply the document cap when documentId is omitted or null", async () => {
    const sent: ChatRequest[] = [];
    const budget = documentCappedBudget(1);
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport(sent, '{"page":1,"blocks":[]}'),
      images: { put: () => assetId() },
      budget,
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const omitted = await provider.recognize({ pageImage: pageImage() });
    const again = await provider.recognize({
      pageImage: pageImage(),
      documentId: null,
    });
    expect(omitted.ok).toBe(true);
    expect(again.ok).toBe(true);
    expect(sent).toHaveLength(2);
    expect(budget.requests.map((request) => request.documentId)).toEqual([
      null,
      null,
    ]);
  });

  it("returns invalid_response when JSON is valid but not a whole-page object", async () => {
    const payloads = [
      "null",
      "42",
      '"blocks"',
      '{"error":"nope"}',
      '{"blocks":"none"}',
    ];
    for (const text of payloads) {
      const provider = createLlmMultimodalProvider({
        transport: fakeTransport([], text),
        images: { put: () => assetId() },
        budget: fakeBudget(),
        vendorId: "openai",
        capability: "multimodal",
        jobId: jobId(),
      });
      const result = await provider.recognize({ pageImage: pageImage() });
      expect(result).toEqual({
        ok: false,
        error: { code: "invalid_response", retryable: false },
      });
    }
  });

  it("returns invalid_response when the model text is not JSON", async () => {
    const provider = createLlmMultimodalProvider({
      transport: fakeTransport([], "not json"),
      images: { put: () => assetId() },
      budget: fakeBudget(),
      vendorId: "openai",
      capability: "multimodal",
      jobId: jobId(),
    });
    const result = await provider.recognize({ pageImage: pageImage() });
    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.error.code).toBe("invalid_response");
  });
});

function pageImage(): PageImage {
  return {
    page: 1,
    mimeType: "image/png",
    bytes: new Uint8Array([9, 8, 7]),
  };
}

function fakeTransport(
  sent: ChatRequest[],
  text: string,
): LlmMultimodalProviderDeps["transport"] {
  return {
    async *send(request) {
      await Promise.resolve();
      sent.push(request);
      const chunk: ChatChunk = { textDelta: text, done: true };
      yield { ok: true, value: chunk };
    },
  };
}

function timeoutTransport(
  onSend?: () => void,
): LlmMultimodalProviderDeps["transport"] {
  return {
    async *send() {
      await Promise.resolve();
      onSend?.();
      const error: ProviderFailure = {
        kind: "timeout",
        retryable: true,
        retryAfterMs: null,
        httpStatus: null,
        vendorCode: null,
        requestId: null,
      };
      yield { ok: false, error };
    },
  };
}

function failingTransport(): LlmMultimodalProviderDeps["transport"] {
  return {
    async *send() {
      await Promise.resolve();
      const error: ProviderFailure = {
        kind: "service_failed",
        retryable: true,
        retryAfterMs: null,
        httpStatus: 500,
        vendorCode: null,
        requestId: null,
      };
      yield { ok: false, error };
    },
  };
}

function fakeBudget(): BudgetGate & {
  reserved: number;
  requests: ReserveRequest[];
} {
  const requests: ReserveRequest[] = [];
  const gate = {
    reserved: 0,
    requests,
    reserve(request: ReserveRequest) {
      gate.reserved += 1;
      requests.push(request);
      return Promise.resolve({ ok: true as const, value: reservation() });
    },
    settle() {
      return Promise.resolve();
    },
    release() {
      return Promise.resolve();
    },
  };
  return gate;
}

function documentCappedBudget(cap: number): BudgetGate & {
  requests: ReserveRequest[];
} {
  const spent = new Map<string, number>();
  const requests: ReserveRequest[] = [];
  return {
    requests,
    reserve(request: ReserveRequest) {
      requests.push(request);
      const documentId = request.documentId ?? null;
      if (documentId !== null) {
        const used = spent.get(documentId) ?? 0;
        if (used + 1 > cap) {
          return Promise.resolve({
            ok: false as const,
            error: {
              code: "budget_exhausted" as const,
              account: {
                vendorId: request.vendorId,
                capability: request.capability,
              },
              limitKind: "amount" as const,
            },
          });
        }
        spent.set(documentId, used + 1);
      }
      return Promise.resolve({ ok: true as const, value: reservation() });
    },
    settle() {
      return Promise.resolve();
    },
    release() {
      return Promise.resolve();
    },
  };
}

function refusingBudget(): BudgetGate {
  return {
    reserve() {
      return Promise.resolve({
        ok: false as const,
        error: {
          code: "budget_exhausted" as const,
          account: { vendorId: "openai", capability: "multimodal" },
          limitKind: "requests" as const,
        },
      });
    },
    settle() {
      return Promise.resolve();
    },
    release() {
      return Promise.resolve();
    },
  };
}

function assetId() {
  return unwrap(parseAssetId("asset-page-1"));
}

function jobId() {
  return unwrap(parseJobId("job-1"));
}

function reservation(): Reservation {
  return { id: unwrap(parseReservationId("res-1")) };
}

function unwrap<T>(result: Result<T, unknown>): T {
  if (!result.ok) {
    throw new Error("id");
  }
  return result.value;
}
