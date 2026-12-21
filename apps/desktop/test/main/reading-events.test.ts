import { beforeEach, expect, it, vi } from "vitest";

import { onEgressConsentRequired } from "../../../../packages/contracts/src/ipc/settings.js";
import {
  onBlockChanged,
  onProgress,
} from "../../../../packages/contracts/src/ipc/translation.js";
import {
  createReadingEvents,
  type ReadingEventTarget,
} from "../../src/main/reading-events.js";

const sent = vi.hoisted(() => ({
  calls: [] as Array<{
    readonly id: number;
    readonly channel: string;
    readonly payload: unknown;
  }>,
  windows: [] as ReadingEventTarget[],
}));

vi.mock("electron", () => {
  return {
    BrowserWindow: {
      getAllWindows() {
        return sent.windows;
      },
    },
  };
});

const documentId = "a".repeat(64);

beforeEach(() => {
  sent.calls = [];
  sent.windows = [];
});

it("sends progress, block, and egress events with contract channels", () => {
  const window = fakeWindow(11);
  sent.windows = [window];
  const events = createReadingEvents();
  events.emitProgress(progressPayload(1));
  events.emitBlockChanged(blockPayload());
  events.emitEgressConsentRequired(egressPayload());
  expect(sent.calls).toEqual([
    {
      id: 11,
      channel: onProgress.channel,
      payload: progressPayload(1),
    },
    {
      id: 11,
      channel: onBlockChanged.channel,
      payload: blockPayload(),
    },
    {
      id: 11,
      channel: onEgressConsentRequired.channel,
      payload: egressPayload(),
    },
  ]);
  expect(onProgress.channel).toBe("translation.onProgress");
  expect(onBlockChanged.channel).toBe("translation.onBlockChanged");
  expect(onEgressConsentRequired.channel).toBe(
    "settings.onEgressConsentRequired",
  );
});

it("drops events when the payload fails the contract schema", () => {
  sent.windows = [fakeWindow(11)];
  const events = createReadingEvents();
  events.emitProgress({ ...progressPayload(1), extra: true });
  events.emitProgress({ ...progressPayload(1), documentId: "short" });
  events.emitProgress({ ...progressPayload(1), done: -1 });
  events.emitBlockChanged({ ...blockPayload(), version: 0 });
  events.emitBlockChanged({ ...blockPayload(), status: "pending" });
  events.emitEgressConsentRequired({
    ...egressPayload(),
    capabilities: [{ id: "t", name: "翻译", sends: ["pdf"] }],
  });
  expect(sent.calls).toEqual([]);
});

it("broadcasts to every live window and skips destroyed ones", () => {
  sent.windows = [
    fakeWindow(11),
    fakeWindow(22, { destroyed: true }),
    fakeWindow(33),
  ];
  const events = createReadingEvents();
  events.emitProgress(progressPayload(2));
  expect(sent.calls.map((item) => item.id)).toEqual([11, 33]);
});

it("skips quietly when there is no window", () => {
  const events = createReadingEvents();
  expect(() => {
    events.emitProgress(progressPayload(1));
  }).not.toThrow();
  expect(sent.calls).toEqual([]);
});

it("skips a window whose webContents is missing or still loading", () => {
  sent.windows = [
    { isDestroyed: () => false },
    fakeWindow(22, { loading: true }),
    fakeWindow(33, { contentsDestroyed: true }),
  ];
  const events = createReadingEvents();
  events.emitBlockChanged(blockPayload());
  expect(sent.calls).toEqual([]);
});

it("does not throw when send fails on one window", () => {
  sent.windows = [
    fakeWindow(11, {
      send() {
        throw new Error("gone");
      },
    }),
    fakeWindow(22),
  ];
  const events = createReadingEvents();
  expect(() => {
    events.emitEgressConsentRequired(egressPayload());
  }).not.toThrow();
  expect(sent.calls.map((item) => item.id)).toEqual([22]);
});

it("sends only to bound windows after bind", () => {
  const first = fakeWindow(11);
  const second = fakeWindow(22);
  sent.windows = [first, second];
  const events = createReadingEvents();
  events.bind(second);
  events.emitProgress(progressPayload(4));
  expect(sent.calls.map((item) => item.id)).toEqual([22]);
});

it("coalesces reentrant progress for the same job", () => {
  const window = fakeWindow(11, {
    send(channel, payload) {
      sent.calls.push({ id: 11, channel, payload });
      if (sent.calls.length === 1) {
        events.emitProgress(progressPayload(2));
        events.emitProgress(progressPayload(3));
      }
    },
  });
  sent.windows = [window];
  const events = createReadingEvents();
  events.emitProgress(progressPayload(1));
  expect(sent.calls.map((item) => item.payload)).toEqual([
    progressPayload(1),
    progressPayload(3),
  ]);
});

it("drops overflow events instead of growing without bound", () => {
  const window = fakeWindow(11, {
    send(channel, payload) {
      sent.calls.push({ id: 11, channel, payload });
      if (sent.calls.length === 1) {
        for (let version = 2; version <= 9; version += 1) {
          events.emitBlockChanged({ ...blockPayload(), version });
        }
      }
    },
  });
  sent.windows = [window];
  const events = createReadingEvents({ maxPending: 3 });
  events.emitBlockChanged(blockPayload());
  expect(sent.calls).toHaveLength(4);
  expect(
    sent.calls.map((item) =>
      isRecord(item.payload) ? item.payload.version : undefined,
    ),
  ).toEqual([1, 2, 3, 4]);
});

it("ignores later emits after release and stays quiet on a second release", () => {
  sent.windows = [fakeWindow(11)];
  const events = createReadingEvents();
  events.emitProgress(progressPayload(1));
  events.release();
  events.release();
  events.emitProgress(progressPayload(2));
  events.bind(fakeWindow(22));
  events.emitBlockChanged(blockPayload());
  expect(sent.calls).toHaveLength(1);
});

function progressPayload(done: number) {
  return {
    jobId: "job-1",
    documentId,
    step: "recognize" as const,
    done,
    total: 10,
    unit: "pages" as const,
  };
}

function blockPayload() {
  return {
    documentId,
    revisionId: "rev-1",
    sourceBlockId: "block-1",
    status: "success" as const,
    version: 1,
    failureKind: null,
  };
}

function egressPayload() {
  return {
    requestId: "req-1",
    vendorId: "vendor-a",
    providerName: "Provider A",
    capabilities: [
      {
        id: "translate",
        name: "翻译",
        sends: ["text_to_translate" as const],
      },
    ],
    isAddition: false,
  };
}

function fakeWindow(
  id: number,
  options: {
    readonly destroyed?: boolean;
    readonly contentsDestroyed?: boolean;
    readonly loading?: boolean;
    readonly send?: (channel: string, payload: unknown) => void;
  } = {},
): ReadingEventTarget {
  const destroyed = options.destroyed === true;
  return {
    isDestroyed() {
      return destroyed;
    },
    webContents: {
      isDestroyed() {
        return options.contentsDestroyed === true || destroyed;
      },
      isLoading() {
        return options.loading === true;
      },
      send(channel, payload) {
        if (options.send !== undefined) {
          options.send(channel, payload);
          return;
        }
        sent.calls.push({ id, channel, payload });
      },
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
