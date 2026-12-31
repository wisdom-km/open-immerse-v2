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

it("records skipped pages without emitting until unfinished work starts", () => {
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
  for (const page of [1, 2]) {
    events.emit({
      documentId: DOC,
      page,
      step: "skip_page",
      status: "skipped",
      atMs: page,
    });
    events.emit({
      documentId: DOC,
      page,
      step: "skip_page",
      status: "skipped",
      atMs: page + 10,
    });
  }
  expect(progressPayloads()).toEqual([]);
  events.emit({
    documentId: DOC,
    page: 3,
    step: "recognize_whole_page",
    status: "started",
    atMs: 20,
  });
  for (const page of [3, 4, 5]) {
    if (page !== 3) {
      events.emit({
        documentId: DOC,
        page,
        step: "recognize_whole_page",
        status: "started",
        atMs: 20 + page,
      });
    }
    events.emit({
      documentId: DOC,
      page,
      step: "recognize_whole_page",
      status: "succeeded",
      atMs: 30 + page,
    });
    events.emit({
      documentId: DOC,
      page,
      step: "translate_page",
      status: "started",
      atMs: 40 + page,
    });
    events.emit({
      documentId: DOC,
      page,
      step: "translate_page",
      status: "succeeded",
      atMs: 50 + page,
    });
  }
  const progress = progressPayloads();
  expect(progress.every((row) => row.done !== 0)).toBe(true);
  expect(recognizeStartedDone(progress, 2)).toBe(true);
  expect(recognizeStartedDone(progress, 3)).toBe(true);
  expect(recognizeStartedDone(progress, 4)).toBe(true);
  expect(progress).toEqual([
    progressRow("pipeline-2", "recognize", 2),
    progressRow("pipeline-2", "recognize", 3),
    progressRow("pipeline-2", "translate", 2),
    progressRow("pipeline-2", "translate", 3),
    progressRow("pipeline-2", "recognize", 3),
    progressRow("pipeline-2", "recognize", 4),
    progressRow("pipeline-2", "translate", 3),
    progressRow("pipeline-2", "translate", 4),
    progressRow("pipeline-2", "recognize", 4),
    progressRow("pipeline-2", "recognize", 5),
    progressRow("pipeline-2", "translate", 4),
    progressRow("pipeline-2", "translate", 5),
  ]);
});

function recognizeStartedDone(
  progress: readonly { step: string; done: number }[],
  done: number,
): boolean {
  return progress.some((row) => row.step === "recognize" && row.done === done);
}

function progressRow(
  jobId: string,
  step: "recognize" | "translate",
  done: number,
) {
  return {
    jobId,
    documentId: DOC,
    step,
    done,
    total: 5,
    unit: "pages",
  };
}

function progressPayloads(): Array<{
  jobId: string;
  documentId: string;
  step: string;
  done: number;
  total: number;
  unit: string;
}> {
  return sent.calls
    .filter((call) => call.channel === "translation.onProgress")
    .map((call) => call.payload)
    .filter(isProgress);
}

function isProgress(payload: unknown): payload is {
  jobId: string;
  documentId: string;
  step: string;
  done: number;
  total: number;
  unit: string;
} {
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
