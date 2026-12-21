import { describe, expect, it } from "vitest";

import { ingestFailure } from "../../src/index.js";
import { createPipelineHarness } from "../../src/testing/pipeline-harness.js";

const DOC = "doc-resume-1";

describe("resume ingest", () => {
  it("skips completed pages and only continues unfinished pages", async () => {
    const harness = createPipelineHarness({ pageCount: 3 });
    harness.recognizer.failPages.push(2);
    const first = await harness.start({
      documentId: DOC,
      pageCount: 3,
      view: "compare",
    });
    expect(first.ok).toBe(true);
    harness.recognizer.failPages.length = 0;
    harness.recognizer.calls.length = 0;
    harness.translator.calls.length = 0;
    harness.extractor.calls.length = 0;
    const resumed = await harness.resume({ documentId: DOC });
    expect(resumed.ok).toBe(true);
    if (!resumed.ok) {
      return;
    }
    expect(resumed.value.pages).toEqual([
      { page: 1, status: "skipped", retryable: false },
      { page: 2, status: "completed", retryable: false },
      { page: 3, status: "skipped", retryable: false },
    ]);
    expect(harness.recognizer.calls).toEqual([{ documentId: DOC, page: 2 }]);
    expect(harness.translator.calls.map((call) => call.page)).toEqual([2]);
  });

  it("AC-02 issues zero recognition and translation requests when resume is idempotent", async () => {
    const harness = createPipelineHarness({ pageCount: 2 });
    const first = await harness.start({
      documentId: DOC,
      pageCount: 2,
      view: "compare",
    });
    expect(first.ok).toBe(true);
    harness.recognizer.calls.length = 0;
    harness.translator.calls.length = 0;
    const second = await harness.resume({ documentId: DOC });
    const third = await harness.start({
      documentId: DOC,
      pageCount: 2,
      view: "compare",
    });
    expect(second.ok).toBe(true);
    expect(third.ok).toBe(true);
    if (second.ok) {
      expect(
        second.value.pages.every((page) => page.status === "skipped"),
      ).toBe(true);
    }
    expect(harness.recognizer.calls).toEqual([]);
    expect(harness.translator.calls).toEqual([]);
  });

  it("does not resume a document that never started the pipeline", async () => {
    const harness = createPipelineHarness({ pageCount: 1 });
    harness.registry.register({ documentId: DOC, pageCount: 1 });
    const result = await harness.resume({ documentId: DOC });
    expect(result).toEqual({
      ok: false,
      error: ingestFailure("not_started"),
    });
    expect(harness.recognizer.calls).toEqual([]);
  });

  it("returns not_found when the document was never registered", async () => {
    const harness = createPipelineHarness();
    const result = await harness.resume({ documentId: DOC });
    expect(result).toEqual({ ok: false, error: ingestFailure("not_found") });
  });
});
