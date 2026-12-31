import { describe, expect, it } from "vitest";

import {
  ingestFailure,
  type ExtractedPage,
  type PageFactsStore,
} from "../../src/index.js";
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

  it("isolates a mismatched recognition page without writing facts or retrying", async () => {
    const harness = createPipelineHarness({ pageCount: 3 });
    const writtenPages: number[] = [];
    const writeRecognition = harness.deps.facts.writeRecognition.bind(
      harness.deps.facts,
    );
    harness.deps.facts.writeRecognition = (documentId, recognition) => {
      writtenPages.push(recognition.page);
      return writeRecognition(documentId, recognition);
    };
    const recognize = harness.recognizer.recognize.bind(harness.recognizer);
    harness.recognizer.recognize = async (input) => {
      const recognized = await recognize(input);
      if (recognized.ok && input.pageImage.page === 2) {
        return {
          ok: true,
          value: { ...recognized.value, page: 99 },
        };
      }
      return recognized;
    };
    const result = await harness.start({
      documentId: DOC,
      pageCount: 3,
      view: "compare",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.pages).toEqual([
      { page: 1, status: "completed", retryable: false },
      { page: 2, status: "failed", retryable: false },
      { page: 3, status: "completed", retryable: false },
    ]);
    expect(writtenPages).toEqual([1, 3]);
    expect(harness.deps.facts.readRecognition(DOC, 2)).toEqual({
      ok: true,
      value: null,
    });
    expect(harness.deps.facts.readRecognition(DOC, 99)).toEqual({
      ok: true,
      value: null,
    });
    expect(
      harness.recognizer.calls.filter((call) => call.page === 2),
    ).toHaveLength(1);
    expect(harness.translator.calls.map((call) => call.page)).toEqual([1, 3]);
    const page2 = harness.deps.facts.read(DOC, 2);
    expect(page2.ok).toBe(true);
    if (!page2.ok) {
      return;
    }
    expect(page2.value.recognized).toBe(false);
    expect(page2.value.recognitionFailed).toBe(true);
    expect(page2.value.recognitionRetryable).toBe(false);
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

  it("re-extracts a page when extracted facts have no page image", async () => {
    const harness = createPipelineHarness({ pageCount: 5 });
    seedCompletedPages(harness, DOC, [1, 2]);
    harness.deps.facts.writeExtracted(DOC, extractedPage(3));
    hideExtractedImage(harness.deps.facts, 3);
    const result = await harness.start({
      documentId: DOC,
      pageCount: 5,
      view: "compare",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.pages.map((page) => page.status)).toEqual([
      "skipped",
      "skipped",
      "completed",
      "completed",
      "completed",
    ]);
    expect(harness.extractor.calls.map((call) => call.page)).toEqual([3, 4, 5]);
    expect(harness.recognizer.calls.map((call) => call.page)).toEqual([
      3, 4, 5,
    ]);
    expect(harness.translator.calls.map((call) => call.page)).toEqual([
      3, 4, 5,
    ]);
  });

  it("stops re-extracting a page after one missing-image fallback", async () => {
    const harness = createPipelineHarness({ pageCount: 1 });
    const readExtracted = harness.deps.facts.readExtracted.bind(
      harness.deps.facts,
    );
    harness.deps.facts.readExtracted = (documentId, page) => {
      const loaded = readExtracted(documentId, page);
      if (!loaded.ok) {
        return loaded;
      }
      return { ok: true, value: null };
    };
    const result = await harness.start({
      documentId: DOC,
      pageCount: 1,
      view: "compare",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.pages).toEqual([
      { page: 1, status: "failed", retryable: true },
    ]);
    expect(harness.extractor.calls).toHaveLength(2);
    expect(harness.recognizer.calls).toEqual([]);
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

function seedCompletedPages(
  harness: ReturnType<typeof createPipelineHarness>,
  documentId: string,
  pages: readonly number[],
): void {
  for (const page of pages) {
    harness.deps.facts.writeExtracted(documentId, extractedPage(page));
    harness.deps.facts.writeRecognition(documentId, {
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
    harness.deps.facts.markAdopted(documentId, page);
    harness.deps.facts.markTranslation(documentId, page, {
      complete: true,
      failed: false,
      retryable: false,
    });
  }
}

function hideExtractedImage(facts: PageFactsStore, page: number): void {
  const readExtracted = facts.readExtracted.bind(facts);
  const clearExtracted = facts.clearExtracted.bind(facts);
  const hidden = { value: true };
  facts.readExtracted = (documentId, current) => {
    if (hidden.value && current === page) {
      return { ok: true, value: null };
    }
    return readExtracted(documentId, current);
  };
  facts.clearExtracted = (documentId, current) => {
    if (current === page) {
      hidden.value = false;
    }
    return clearExtracted(documentId, current);
  };
}

function extractedPage(page: number): ExtractedPage {
  return {
    page,
    image: {
      page,
      mimeType: "image/png",
      bytes: Uint8Array.from([page]),
    },
    textLayer: {
      page,
      textLayer: "trusted",
      glyphs: [
        {
          text: `page-${String(page)}`,
          bbox: { x: 0.1, y: 0.1, width: 0.4, height: 0.05 },
        },
      ],
    },
  };
}
