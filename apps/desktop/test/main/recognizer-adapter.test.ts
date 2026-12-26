import { expect, it } from "vitest";

import { createRecognizerAdapter } from "../../src/main/recognizer-adapter.js";
import {
  emptyChatImages,
  resolveProviderTransport,
} from "../../src/main/provider-transport-wiring.js";
import {
  TEST_SECRET,
  allowEgress,
  createFakeBudget,
  createFakeChatTransport,
  hangingFetch,
  mockFetch,
  openaiBinding,
  openaiChat,
} from "./provider-fakes.js";

const PAGE = {
  page: 1,
  mimeType: "image/png" as const,
  bytes: Uint8Array.from([1, 2, 3, 4]),
};

const LAYER = {
  page: 1,
  textLayer: "trusted" as const,
  glyphs: [],
};

it("returns normalized blocks when the multimodal provider succeeds", async () => {
  const mocked = mockFetch(() =>
    openaiChat(
      JSON.stringify({
        page: 1,
        blocks: [
          {
            kind: "paragraph",
            text: "Body text.",
            latex: null,
            bbox: { x: 0.1, y: 0.2, width: 0.5, height: 0.08 },
          },
        ],
      }),
    ),
  );
  const budget = createFakeBudget();
  const recognizer = createRecognizerAdapter({
    budget,
    resolveTransport: (images) =>
      resolveProviderTransport({
        binding: openaiBinding(),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images,
        capability: "multimodal",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
        timeoutMs: 1000,
      }),
  });
  const result = await recognizer.recognize({
    documentId: "doc-1",
    pageImage: PAGE,
    textLayer: LAYER,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.value.page).toBe(1);
  expect(result.value.blocks[0]?.text).toBe("Body text.");
  expect(mocked.calls).toHaveLength(1);
  expect(budget.reserves[0]?.documentId).toBe("doc-1");
});

it("rejects without sending when the multimodal service is unconfigured", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const recognizer = createRecognizerAdapter({
    budget: createFakeBudget(),
    resolveTransport: () =>
      resolveProviderTransport({
        binding: null,
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget: createFakeBudget(),
        images: emptyChatImages(),
        capability: "multimodal",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
      }),
  });
  const result = await recognizer.recognize({
    documentId: "doc-1",
    pageImage: PAGE,
    textLayer: LAYER,
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "rejected", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("returns budget_exhausted and sends zero requests when reserve is refused", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const budget = createFakeBudget({ refuse: true });
  const recognizer = createRecognizerAdapter({
    budget,
    resolveTransport: (images) =>
      resolveProviderTransport({
        binding: openaiBinding(),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images,
        capability: "multimodal",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
        timeoutMs: 1000,
      }),
  });
  const result = await recognizer.recognize({
    documentId: "doc-1",
    pageImage: PAGE,
    textLayer: LAYER,
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "budget_exhausted", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("returns cancelled when the signal is already aborted", async () => {
  const mocked = mockFetch(() => openaiChat("unused"));
  const budget = createFakeBudget();
  const recognizer = createRecognizerAdapter({
    budget,
    resolveTransport: (images) =>
      resolveProviderTransport({
        binding: openaiBinding(),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images,
        capability: "multimodal",
        createTransport: createFakeChatTransport,
        fetch: mocked.fetch,
        timeoutMs: 1000,
      }),
  });
  const result = await recognizer.recognize({
    documentId: "doc-1",
    pageImage: PAGE,
    textLayer: LAYER,
    signal: { aborted: true },
  });
  expect(result).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
  expect(mocked.calls).toHaveLength(0);
});

it("maps provider HTTP failure to provider_failed", async () => {
  const budget = createFakeBudget();
  const recognizer = createRecognizerAdapter({
    budget,
    resolveTransport: (images) =>
      resolveProviderTransport({
        binding: openaiBinding(),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images,
        capability: "multimodal",
        createTransport: createFakeChatTransport,
        fetch: () =>
          Promise.resolve(
            new Response("nope", {
              status: 500,
              headers: { "content-type": "text/plain" },
            }),
          ),
        timeoutMs: 1000,
      }),
  });
  const result = await recognizer.recognize({
    documentId: "doc-1",
    pageImage: PAGE,
    textLayer: LAYER,
  });
  expect(result.ok).toBe(false);
  if (result.ok) {
    return;
  }
  expect(result.error.code).toBe("provider_failed");
});

it("aborts an in-flight recognize call when the signal fires", async () => {
  const budget = createFakeBudget();
  const abort = new AbortController();
  const recognizer = createRecognizerAdapter({
    budget,
    resolveTransport: (images) =>
      resolveProviderTransport({
        binding: openaiBinding(),
        readSecret: () => TEST_SECRET,
        egress: allowEgress(),
        budget,
        images,
        capability: "multimodal",
        createTransport: createFakeChatTransport,
        fetch: hangingFetch(),
        timeoutMs: 5000,
      }),
  });
  const pending = recognizer.recognize({
    documentId: "doc-1",
    pageImage: PAGE,
    textLayer: LAYER,
    signal: abort.signal,
  });
  abort.abort();
  const result = await pending;
  expect(result).toEqual({
    ok: false,
    error: { code: "cancelled", retryable: false },
  });
});
