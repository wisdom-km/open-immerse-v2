import { describe, expect, it } from "vitest";

import { ingestFailure } from "../../src/index.js";
import { createPipelineHarness } from "../../src/testing/pipeline-harness.js";

const DOC = "doc-pipeline-1";

describe("start pipeline", () => {
  it("AC-92 recognizes and translates every page on the happy path", async () => {
    const harness = createPipelineHarness({ pageCount: 2 });
    const result = await harness.start({
      documentId: DOC,
      pageCount: 2,
      view: "compare",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.pages.map((page) => page.status)).toEqual([
      "completed",
      "completed",
    ]);
    expect(harness.recognizer.calls).toEqual([
      { documentId: DOC, page: 1 },
      { documentId: DOC, page: 2 },
    ]);
    expect(harness.translator.calls.map((call) => call.documentId)).toEqual([
      DOC,
      DOC,
    ]);
    expect(harness.extractor.calls).toHaveLength(2);
  });

  it("isolates a single page recognition failure and continues", async () => {
    const harness = createPipelineHarness({ pageCount: 3 });
    harness.recognizer.failPages.push(2);
    const result = await harness.start({
      documentId: DOC,
      pageCount: 3,
      view: "translation",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.pages).toEqual([
      { page: 1, status: "completed", retryable: false },
      { page: 2, status: "failed", retryable: true },
      { page: 3, status: "completed", retryable: false },
    ]);
    expect(harness.translator.calls.map((call) => call.page)).toEqual([1, 3]);
  });

  it("AC-61 makes zero recognition requests when egress is refused", async () => {
    const harness = createPipelineHarness({ pageCount: 2 });
    harness.egress.recognition = "refused";
    const result = await harness.start({
      documentId: DOC,
      pageCount: 2,
      view: "compare",
    });
    expect(result).toEqual({
      ok: false,
      error: ingestFailure("egress_refused"),
    });
    expect(harness.recognizer.calls).toEqual([]);
    expect(harness.translator.calls).toEqual([]);
  });

  it("AC-61 makes zero recognition requests when egress asks", async () => {
    const harness = createPipelineHarness({ pageCount: 1 });
    harness.egress.recognition = "ask";
    const result = await harness.start({
      documentId: DOC,
      pageCount: 1,
      view: "compare",
    });
    expect(result).toEqual({
      ok: false,
      error: ingestFailure("consent_required"),
    });
    expect(harness.recognizer.calls).toEqual([]);
  });

  it("returns cancelled and issues no requests when the signal is already aborted", async () => {
    const harness = createPipelineHarness({ pageCount: 2 });
    const signal = { aborted: true };
    const result = await harness.start({
      documentId: DOC,
      pageCount: 2,
      view: "compare",
      signal,
    });
    expect(result).toEqual({ ok: false, error: ingestFailure("cancelled") });
    expect(harness.extractor.calls).toEqual([]);
    expect(harness.recognizer.calls).toEqual([]);
    expect(harness.translator.calls).toEqual([]);
  });

  it("stops new paid work when cancelled after the first page", async () => {
    const harness = createPipelineHarness({ pageCount: 3 });
    const signal = { aborted: false };
    harness.recognizer.afterRecognize = (page) => {
      if (page === 1) {
        signal.aborted = true;
      }
    };
    const result = await harness.start({
      documentId: DOC,
      pageCount: 3,
      view: "compare",
      signal,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.stopped).toEqual(ingestFailure("cancelled"));
    expect(harness.recognizer.calls.map((call) => call.page)).toEqual([1]);
    expect(harness.translator.calls.map((call) => call.page)).not.toContain(2);
    expect(harness.translator.calls.map((call) => call.page)).not.toContain(3);
  });

  it("does not start recognition when the view is original", async () => {
    const harness = createPipelineHarness({ pageCount: 1 });
    const result = await harness.start({
      documentId: DOC,
      pageCount: 1,
      view: "original",
    });
    expect(result).toEqual({ ok: false, error: ingestFailure("not_started") });
    expect(harness.recognizer.calls).toEqual([]);
  });
});
