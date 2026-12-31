import { expect, it } from "vitest";

import type {
  PageExtractor,
  TranslationScheduler,
  WholePageRecognizer,
} from "../src/main/ingest-local-types.js";

import { createDesktopPageFactsStore } from "../src/main/ingest-runtime.js";
import { createIngestHost } from "../src/main/ingest-wiring.js";

const DOC = "doc-ingest-1";

it("returns a job id immediately and reuses it while the document is locked", async () => {
  const gate = deferred();
  const extractor = slowExtractor(gate.promise);
  const host = createIngestHost({
    storage: null,
    pageCountFor: () => 1,
    deps: happyDeps(extractor),
  });
  const first = await host.startDocument({ documentId: DOC, pageCount: 1 });
  expect(first).toEqual({
    ok: true,
    value: { jobId: "pipeline-1", reusedBlocks: 0, queuedBlocks: 0 },
  });
  const second = await host.startDocument({ documentId: DOC, pageCount: 1 });
  expect(second).toEqual(first);
  expect(host.lock.current(DOC)?.jobId).toBe("pipeline-1");
  gate.resolve();
  await host.whenIdle(DOC);
  expect(extractor.calls).toBe(1);
  const third = await host.startDocument({ documentId: DOC, pageCount: 1 });
  expect(third).toEqual({
    ok: true,
    value: { jobId: "noop", reusedBlocks: 0, queuedBlocks: 0 },
  });
  expect(extractor.calls).toBe(1);
});

it("lets different documents run pipelines at the same time", async () => {
  const gate = deferred();
  const extractor = slowExtractor(gate.promise);
  const host = createIngestHost({
    storage: null,
    deps: happyDeps(extractor),
  });
  await host.startDocument({ documentId: "doc-a", pageCount: 1 });
  await host.startDocument({ documentId: "doc-b", pageCount: 1 });
  await waitFor(() => extractor.calls === 2);
  gate.resolve();
  await host.whenIdle("doc-a");
  await host.whenIdle("doc-b");
  expect(extractor.documents).toEqual(["doc-a", "doc-b"]);
});

it("cancels the running pipeline for a job id", async () => {
  const gate = deferred();
  const extractor = slowExtractor(gate.promise);
  const host = createIngestHost({
    storage: null,
    deps: happyDeps(extractor),
  });
  const started = await host.startDocument({ documentId: DOC, pageCount: 1 });
  expect(started).toMatchObject({ ok: true, value: { jobId: "pipeline-1" } });
  expect(await host.cancelDocument({ jobId: "pipeline-1" })).toEqual({
    ok: true,
    value: { jobId: "pipeline-1" },
  });
  gate.resolve();
  await host.whenIdle(DOC);
  expect(await host.cancelDocument({ jobId: "pipeline-1" })).toEqual({
    ok: false,
    error: { code: "not_found", retryable: false },
  });
});

it("returns noop without preflight when every recorded page is settled", async () => {
  const facts = createDesktopPageFactsStore();
  seedSettledPages(facts, DOC, 5);
  let preflightCalls = 0;
  const extractor = countingExtractor();
  let resolveCalls = 0;
  const host = createIngestHost({
    storage: null,
    recordedPageCount: () => 5,
    pageCountFor: () => {
      resolveCalls += 1;
      return 5;
    },
    preflight: () => {
      preflightCalls += 1;
      return Promise.resolve({
        ok: false,
        error: { code: "budget_exhausted", retryable: false },
      });
    },
    deps: { ...happyDeps(extractor), facts },
  });
  expect(await host.startDocument({ documentId: DOC })).toEqual({
    ok: true,
    value: { jobId: "noop", reusedBlocks: 0, queuedBlocks: 0 },
  });
  expect(preflightCalls).toBe(0);
  expect(resolveCalls).toBe(0);
  expect(extractor.calls).toBe(0);
});

it("does not short-circuit when recorded page count is unknown", async () => {
  const facts = createDesktopPageFactsStore();
  seedSettledPages(facts, DOC, 5);
  let preflightCalls = 0;
  const extractor = countingExtractor();
  const host = createIngestHost({
    storage: null,
    recordedPageCount: () => undefined,
    pageCountFor: () => 5,
    preflight: () => {
      preflightCalls += 1;
      return Promise.resolve({
        ok: false,
        error: { code: "egress_refused", retryable: false },
      });
    },
    deps: { ...happyDeps(extractor), facts },
  });
  expect(await host.startDocument({ documentId: DOC })).toEqual({
    ok: false,
    error: { code: "egress_refused", retryable: false },
  });
  expect(preflightCalls).toBe(1);
});

it("returns invalid_payload for an empty document id", async () => {
  const host = createIngestHost({ storage: null });
  expect(await host.startDocument({ documentId: "" })).toEqual({
    ok: false,
    error: { code: "invalid_payload", retryable: false },
  });
});

it("returns handler_threw after the host is closed", async () => {
  const host = createIngestHost({ storage: null });
  host.close();
  expect(await host.startDocument({ documentId: DOC, pageCount: 1 })).toEqual({
    ok: false,
    error: { code: "handler_threw", retryable: true },
  });
});

it("returns consent_required without waiting for page count", async () => {
  const waited: string[] = [];
  const host = createIngestHost({
    storage: null,
    pageCountFor: () =>
      new Promise<number | undefined>(() => {
        return undefined;
      }),
    preflight: () =>
      Promise.resolve({
        ok: false,
        error: { code: "consent_required", retryable: false },
        vendorId: "vendor-a",
      }),
    onConsentWait: (documentId, vendorId) => {
      waited.push(`${vendorId}:${documentId}`);
    },
  });
  const started = await Promise.race([
    host.startDocument({ documentId: DOC }),
    sleep(200).then(() => "timed-out"),
  ]);
  expect(started).toEqual({
    ok: false,
    error: { code: "consent_required", retryable: false },
  });
  expect(waited).toEqual([`vendor-a:${DOC}`]);
});

it("starts an unregistered document when resume is requested", async () => {
  const extractor = countingExtractor();
  const host = createIngestHost({
    storage: null,
    pageCountFor: () => 1,
    deps: happyDeps(extractor),
  });
  const resumed = await host.resumeDocument({ documentId: DOC });
  expect(resumed).toMatchObject({ ok: true, value: { jobId: "pipeline-1" } });
  await host.whenIdle(DOC);
  expect(extractor.calls).toBe(1);
});

it("resumes a document that already started the pipeline", async () => {
  const extractor = countingExtractor();
  const host = createIngestHost({
    storage: null,
    deps: happyDeps(extractor),
  });
  await host.startDocument({ documentId: DOC, pageCount: 1 });
  await host.whenIdle(DOC);
  expect(extractor.calls).toBe(1);
  const resumed = await host.resumeDocument({ documentId: DOC });
  expect(resumed).toMatchObject({ ok: true, value: { jobId: "pipeline-2" } });
  await host.whenIdle(DOC);
});

function seedSettledPages(
  facts: ReturnType<typeof createDesktopPageFactsStore>,
  documentId: string,
  pageCount: number,
): void {
  for (let page = 1; page <= pageCount; page += 1) {
    facts.writeExtracted(documentId, extracted(page));
    facts.writeRecognition(documentId, {
      page,
      blocks: [
        {
          blockId: `b${String(page)}`,
          kind: "paragraph",
          text: `page-${String(page)}`,
          latex: null,
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    });
    facts.markAdopted(documentId, page);
    facts.markTranslation(documentId, page, {
      complete: true,
      failed: false,
      retryable: false,
    });
  }
}

function happyDeps(extractor: PageExtractor) {
  return {
    extractor,
    recognizer: fakeRecognizer(),
    translator: fakeTranslator(),
    egress: {
      check() {
        return Promise.resolve("allow" as const);
      },
    },
  };
}

function countingExtractor(): PageExtractor & { calls: number } {
  const extractor = {
    calls: 0,
    extract(input: { documentId: string; page: number }) {
      extractor.calls += 1;
      return Promise.resolve({
        ok: true as const,
        value: extracted(input.page),
      });
    },
  };
  return extractor;
}

function slowExtractor(wait: Promise<void>): PageExtractor & {
  calls: number;
  documents: string[];
} {
  const extractor = {
    calls: 0,
    documents: [] as string[],
    async extract(input: {
      documentId: string;
      page: number;
      signal?: { aborted: boolean };
    }) {
      extractor.calls += 1;
      extractor.documents.push(input.documentId);
      await wait;
      if (input.signal?.aborted === true) {
        return {
          ok: false as const,
          error: { code: "cancelled" as const, retryable: false },
        };
      }
      return { ok: true as const, value: extracted(input.page) };
    },
  };
  return extractor;
}

function fakeRecognizer(): WholePageRecognizer {
  return {
    recognize(input) {
      return Promise.resolve({
        ok: true,
        value: {
          page: input.pageImage.page,
          blocks: [
            {
              blockId: `b${String(input.pageImage.page)}`,
              kind: "paragraph",
              text: `page-${String(input.pageImage.page)}`,
              latex: null,
              bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
            },
          ],
        },
      });
    },
  };
}

function fakeTranslator(): TranslationScheduler {
  return {
    status() {
      return {
        ok: true,
        value: { complete: false, failed: false, retryable: true },
      };
    },
    translatePage() {
      return Promise.resolve({
        ok: true,
        value: { complete: true, failed: false, retryable: false },
      });
    },
  };
}

function extracted(page: number) {
  return {
    page,
    image: {
      page,
      mimeType: "image/png" as const,
      bytes: Uint8Array.from([page]),
    },
    textLayer: {
      page,
      textLayer: "trusted" as const,
      glyphs: [
        {
          text: `page-${String(page)}`,
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    },
  };
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  const held = {
    resolve: (): void => {
      return;
    },
  };
  const promise = new Promise<void>((resolve) => {
    held.resolve = resolve;
  });
  return {
    promise,
    resolve: () => {
      held.resolve();
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitFor(ready: () => boolean): Promise<void> {
  for (let step = 0; step < 50; step += 1) {
    if (ready()) {
      return;
    }
    await Promise.resolve();
  }
  throw new Error("condition not reached");
}
