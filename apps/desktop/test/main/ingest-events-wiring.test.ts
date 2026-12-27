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
