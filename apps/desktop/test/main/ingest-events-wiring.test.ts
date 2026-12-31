import { expect, it, vi } from "vitest";

import { createDocumentPipelineLock } from "../../src/main/document-pipeline-lock.js";
import { createIngestReadingEvents } from "../../src/main/ingest-events-wiring.js";
import {
  createReadingEvents,
  type ReadingEventTarget,
} from "../../src/main/reading-events.js";

const sent = vi.hoisted(() => ({
  calls: [] as Array<{ channel: string; payload: unknown }>,
}));

vi.mock("electron", () => {
  return {
    BrowserWindow: {
      getAllWindows() {
        return [fakeWindow()];
      },
    },
  };
});

const DOC = "a".repeat(64);

it("maps recognize_whole_page and translate_page onto contract progress steps", () => {
  sent.calls = [];
  const lock = createDocumentPipelineLock();
  lock.tryBegin(DOC, {
    jobId: "pipeline-1",
    abort: new AbortController(),
    kind: "pipeline",
  });
  const events = createIngestReadingEvents({
    events: createReadingEvents(),
    lock,
    pageCountOf: () => 2,
  });
  events.emit({
    documentId: DOC,
    page: 1,
    step: "recognize_whole_page",
    status: "succeeded",
    atMs: 1,
  });
  events.emit({
    documentId: DOC,
    page: 1,
    step: "translate_page",
    status: "succeeded",
    atMs: 2,
  });
  expect(sent.calls).toEqual([
    {
      channel: "translation.onProgress",
      payload: {
        jobId: "pipeline-1",
        documentId: DOC,
        step: "recognize",
        done: 1,
        total: 2,
        unit: "pages",
      },
    },
    {
      channel: "translation.onProgress",
      payload: {
        jobId: "pipeline-1",
        documentId: DOC,
        step: "translate",
        done: 1,
        total: 2,
        unit: "pages",
      },
    },
  ]);
});

it("counts skip_page once and reports resume started from completed pages", () => {
  sent.calls = [];
  const lock = createDocumentPipelineLock();
  lock.tryBegin(DOC, {
    jobId: "pipeline-2",
    abort: new AbortController(),
    kind: "pipeline",
  });
  const events = createIngestReadingEvents({
    events: createReadingEvents(),
    lock,
    pageCountOf: () => 5,
  });
  events.emit({
    documentId: DOC,
    page: 1,
    step: "skip_page",
    status: "skipped",
    atMs: 1,
  });
  events.emit({
    documentId: DOC,
    page: 1,
    step: "skip_page",
    status: "skipped",
    atMs: 2,
  });
  events.emit({
    documentId: DOC,
    page: 2,
    step: "skip_page",
    status: "skipped",
    atMs: 3,
  });
  events.emit({
    documentId: DOC,
    page: 2,
    step: "skip_page",
    status: "skipped",
    atMs: 4,
  });
  events.emit({
    documentId: DOC,
    page: 3,
    step: "recognize_whole_page",
    status: "started",
    atMs: 5,
  });
  const started = sent.calls.find(
    (call) =>
      isProgress(call.payload) &&
      call.payload.step === "recognize" &&
      call.payload.done === 2,
  );
  expect(started?.payload).toEqual({
    jobId: "pipeline-2",
    documentId: DOC,
    step: "recognize",
    done: 2,
    total: 5,
    unit: "pages",
  });
  for (const page of [3, 4, 5]) {
    events.emit({
      documentId: DOC,
      page,
      step: "recognize_whole_page",
      status: "succeeded",
      atMs: 10 + page,
    });
    events.emit({
      documentId: DOC,
      page,
      step: "translate_page",
      status: "started",
      atMs: 20 + page,
    });
    events.emit({
      documentId: DOC,
      page,
      step: "translate_page",
      status: "succeeded",
      atMs: 30 + page,
    });
  }
  const finished = [...sent.calls]
    .reverse()
    .find(
      (call) => isProgress(call.payload) && call.payload.step === "translate",
    );
  expect(finished?.payload).toEqual({
    jobId: "pipeline-2",
    documentId: DOC,
    step: "translate",
    done: 5,
    total: 5,
    unit: "pages",
  });
});

function isProgress(
  payload: unknown,
): payload is { step: string; done: number } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "step" in payload &&
    "done" in payload
  );
}

function fakeWindow(): ReadingEventTarget {
  return {
    isDestroyed: () => false,
    webContents: {
      isDestroyed: () => false,
      isLoading: () => false,
      send(channel: string, payload: unknown) {
        sent.calls.push({ channel, payload });
      },
    },
  };
}
