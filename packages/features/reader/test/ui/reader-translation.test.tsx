// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { VIEW_EMPTY_COPY } from "../../src/ui/copy.js";
import { publishEgressConsentDecision } from "../../src/ui/egress-consent-decision.js";
import { PARSE_UNCONFIGURED_SENTENCE } from "../../src/ui/parse-degrade-copy.js";
import type { ReaderClient } from "../../src/ui/reader-client.js";
import { ReaderScreen } from "../../src/ui/reader-screen.js";
import {
  NOTICE_BUDGET_EXHAUSTED,
  NOTICE_CANCELLED,
  NOTICE_CONSENT,
  NOTICE_DISMISS,
  NOTICE_EGRESS,
  NOTICE_READ_FAILED,
  TASK_CANCEL,
} from "../../src/ui/translation-copy.js";
import type {
  TranslationBlock,
  TranslationBlockChanged,
  TranslationPort,
  TranslationProgress,
} from "../../src/ui/translation-types.js";
import type { ReaderNav } from "../../src/ui/use-bound-nav.js";

afterEach(() => {
  cleanup();
  document.querySelector(".oi-egress-dialog")?.remove();
});

it("does not start translation in original mode", async () => {
  const port = fakePort();
  await openReader(port);
  expect(port.starts).toBe(0);
  expect(port.reads).toBe(0);
});

it("reads blocks then starts when switching to contrast", async () => {
  const port = fakePort({ blocks: [] });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  expect(port.reads).toBeGreaterThan(0);
  expect(screen.getByText("第 1 / 3 页")).toBeTruthy();
});

it("shows current blocks then starts when every block is already current", async () => {
  const port = fakePort({ blocks: [block("current")] });
  const nav = await openReader(port);
  act(() => {
    nav.viewTranslation();
  });
  await waitFor(() => {
    expect(screen.getByText("当前译文")).toBeTruthy();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  expect(port.reads).toBeGreaterThan(0);
});

it("does not start when AI is unconfigured and keeps existing translation blocks", async () => {
  const port = fakePort({ blocks: [block("current")] });
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const caps = { ready: false };
  const nav = await openReader(port, {
    async readParseCapabilities() {
      await held;
      caps.ready = true;
      return { ok: true as const, state: "unconfigured" };
    },
  });
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText("当前译文")).toBeTruthy();
  expect(port.starts).toBe(0);
  release?.();
  await waitFor(() => {
    expect(caps.ready).toBe(true);
  });
  await act(async () => {
    await Promise.resolve();
  });
  expect(screen.getByText("当前译文")).toBeTruthy();
  expect(port.starts).toBe(0);
});

it("shows finished pages then starts when only some pages are translated", async () => {
  const port = fakePort({
    blocks: [namedBlock("b1", "第一页译文"), namedBlock("b2", "第二页译文")],
  });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText("第一页译文")).toBeTruthy();
  expect(screen.getByText("第二页译文")).toBeTruthy();
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  expect(port.reads).toBeGreaterThan(0);
});

it("keeps finished pages when remaining work is refused after start", async () => {
  const port = fakePort({
    blocks: [block("current")],
    startCode: "egress_refused",
  });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText("当前译文")).toBeTruthy();
  expect(await screen.findByText(NOTICE_EGRESS)).toBeTruthy();
  expect(port.starts).toBe(1);
  expect(screen.getByText("当前译文")).toBeTruthy();
});

it("treats not_found as missing translation and starts", async () => {
  const port = fakePort({ readCode: "not_found" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  expect(screen.queryByText(NOTICE_READ_FAILED)).toBeNull();
});

it("shows a read failure instead of the empty state", async () => {
  const port = fakePort({ readCode: "handler_threw" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText(NOTICE_READ_FAILED)).toBeTruthy();
  expect(screen.queryByText(VIEW_EMPTY_COPY)).toBeNull();
  expect(port.starts).toBe(0);
});

it("does not start when AI is unconfigured and keeps the degrade sentence", async () => {
  const port = fakePort({ blocks: [] });
  const nav = await openReader(port, {
    readParseCapabilities() {
      return Promise.resolve({ ok: true as const, state: "unconfigured" });
    },
  });
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText(PARSE_UNCONFIGURED_SENTENCE)).toBeTruthy();
  expect(port.starts).toBe(0);
});

it("starts after capabilities become configured on a new client", async () => {
  const port = fakePort({ blocks: [] });
  let nav: ReaderNav | undefined;
  const view = render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(port, {
        readParseCapabilities() {
          return Promise.resolve({ ok: true as const, state: "unconfigured" });
        },
      })}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  act(() => {
    nav?.viewContrast();
  });
  expect(await screen.findByText(PARSE_UNCONFIGURED_SENTENCE)).toBeTruthy();
  expect(port.starts).toBe(0);
  view.rerender(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(port)}
      onLeave={() => undefined}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
});

it("shows page progress, cancels once, and clears the chip", async () => {
  const port = fakePort({ blocks: [] });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 1,
      jobId: "job-1",
      step: "recognize",
      total: 4,
      unit: "pages",
    });
  });
  const chip = await screen.findByRole("button", { name: "识别 1 / 4 页" });
  fireEvent.click(chip);
  fireEvent.click(screen.getByRole("button", { name: TASK_CANCEL }));
  fireEvent.click(screen.getByRole("button", { name: TASK_CANCEL }));
  await waitFor(() => {
    expect(port.cancels).toBe(1);
  });
  expect(await screen.findByText(NOTICE_CANCELLED)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "识别 1 / 4 页" })).toBeNull();
});

it("does not flash consent copy when allow is followed by late progress", async () => {
  const port = fakePort({ blocks: [], startCode: "consent_required" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    publishEgressConsentDecision(true);
  });
  await act(async () => {
    await new Promise((resolve) => {
      window.setTimeout(resolve, 600);
    });
  });
  expect(screen.queryByText(NOTICE_CONSENT)).toBeNull();
  expect(screen.queryByText(NOTICE_EGRESS)).toBeNull();
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 1,
      jobId: "job-1",
      step: "translate",
      total: 4,
      unit: "pages",
    });
  });
  expect(
    await screen.findByRole("button", { name: "翻译 1 / 4 页" }),
  ).toBeTruthy();
});

it("shows egress refused copy when consent is denied", async () => {
  const port = fakePort({ blocks: [], startCode: "consent_required" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    publishEgressConsentDecision(false);
  });
  expect(await screen.findByText(NOTICE_EGRESS)).toBeTruthy();
  expect(screen.queryByText(NOTICE_CONSENT)).toBeNull();
});

it("shows consent copy when the egress dialog is dismissed", async () => {
  const port = fakePort({ blocks: [], startCode: "consent_required" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    publishEgressConsentDecision(null);
  });
  expect(await screen.findByText(NOTICE_CONSENT)).toBeTruthy();
  expect(screen.queryByText(NOTICE_EGRESS)).toBeNull();
});

it("keeps the progress chip when recognition reports completion", async () => {
  const port = fakePort({ blocks: [] });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 4,
      jobId: "job-1",
      step: "recognize",
      total: 4,
      unit: "pages",
    });
  });
  expect(
    await screen.findByRole("button", { name: "识别 4 / 4 页" }),
  ).toBeTruthy();
});

it("clears the progress chip when translation reports completion", async () => {
  const port = fakePort({ blocks: [] });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 4,
      jobId: "job-1",
      step: "translate",
      total: 4,
      unit: "pages",
    });
  });
  expect(screen.queryByRole("button", { name: "翻译 4 / 4 页" })).toBeNull();
  expect(document.querySelector(".oi-reader-task-chip")).toBeNull();
});

it("treats cancel not_found as a finished job without a read failure", async () => {
  const port = fakePort({ blocks: [], cancelCode: "not_found" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 1,
      jobId: "job-1",
      step: "recognize",
      total: 4,
      unit: "pages",
    });
  });
  fireEvent.click(await screen.findByRole("button", { name: "识别 1 / 4 页" }));
  fireEvent.click(screen.getByRole("button", { name: TASK_CANCEL }));
  await waitFor(() => {
    expect(port.cancels).toBe(1);
  });
  expect(screen.queryByText(NOTICE_READ_FAILED)).toBeNull();
  expect(screen.queryByRole("button", { name: "识别 1 / 4 页" })).toBeNull();
});

it("dismisses the read-failure notice", async () => {
  const port = fakePort({ readCode: "handler_threw" });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText(NOTICE_READ_FAILED)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: NOTICE_DISMISS }));
  expect(screen.queryByText(NOTICE_READ_FAILED)).toBeNull();
});

it("ignores a stale block read that finishes after a newer one", async () => {
  let releaseFirst: ((blocks: readonly TranslationBlock[]) => void) | undefined;
  const first = new Promise<readonly TranslationBlock[]>((resolve) => {
    releaseFirst = resolve;
  });
  const port = fakePort({ blocks: [] });
  let reads = 0;
  port.getBlocks = () => {
    port.reads += 1;
    reads += 1;
    if (reads === 3) {
      return first.then((blocks) => ({ ok: true as const, blocks }));
    }
    if (reads > 3) {
      return Promise.resolve({
        ok: true as const,
        blocks: [block("current")],
      });
    }
    return Promise.resolve({ ok: true as const, blocks: [] });
  };
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 1,
      jobId: "job-1",
      step: "translate",
      total: 4,
      unit: "pages",
    });
  });
  await waitFor(() => {
    expect(port.reads).toBeGreaterThanOrEqual(3);
  });
  act(() => {
    port.emitProgress({
      documentId: "paper",
      done: 2,
      jobId: "job-1",
      step: "translate",
      total: 4,
      unit: "pages",
    });
  });
  expect(await screen.findByText("当前译文")).toBeTruthy();
  releaseFirst?.([]);
  await act(async () => {
    await Promise.resolve();
  });
  expect(screen.getByText("当前译文")).toBeTruthy();
});

it("starts again after leaving translation mode while start is in flight", async () => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const port = fakePort({ blocks: [], startHold: pending });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(1);
  });
  act(() => {
    nav.viewOriginal();
  });
  release?.();
  act(() => {
    nav.viewContrast();
  });
  await waitFor(() => {
    expect(port.starts).toBe(2);
  });
});

it("maps budget_exhausted without a settings link", async () => {
  const port = fakePort({ blocks: [], startCode: "budget_exhausted" });
  const nav = await openReader(port, {}, () => undefined);
  act(() => {
    nav.viewContrast();
  });
  expect(await screen.findByText(NOTICE_BUDGET_EXHAUSTED)).toBeTruthy();
  expect(screen.queryByText("去设置")).toBeNull();
});

it("retranslates one block and ignores a second click while busy", async () => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const port = fakePort({
    blocks: [block("never_succeeded", "network")],
    retranslateHold: pending,
  });
  const nav = await openReader(port);
  act(() => {
    nav.viewContrast();
  });
  const retry = await screen.findByRole("button", { name: "重译" });
  fireEvent.click(retry);
  fireEvent.click(retry);
  expect(port.retranslates).toEqual(["b1"]);
  release?.();
  await waitFor(() => {
    expect(retry).toHaveProperty("disabled", false);
  });
});

async function openReader(
  port: FakePort,
  over: Partial<ReaderClient> = {},
  onOpenSettings?: () => void,
): Promise<ReaderNav> {
  let nav: ReaderNav | undefined;
  render(
    <ReaderScreen
      id="paper"
      title="Paper"
      client={client(port, over)}
      onLeave={() => undefined}
      onOpenSettings={onOpenSettings}
      onBindNav={(next) => {
        nav = next;
      }}
    />,
  );
  expect(await screen.findByText("第 1 / 3 页")).toBeTruthy();
  if (nav === undefined) throw new Error("nav");
  return nav;
}

type FakePort = TranslationPort & {
  starts: number;
  reads: number;
  cancels: number;
  retranslates: string[];
  emitProgress: (payload: TranslationProgress) => void;
  emitBlockChanged: (payload: TranslationBlockChanged) => void;
};

function fakePort(
  options: {
    readonly blocks?: readonly TranslationBlock[];
    readonly readCode?: string;
    readonly startCode?: string;
    readonly cancelCode?: string;
    readonly startHold?: Promise<void>;
    readonly retranslateHold?: Promise<void>;
  } = {},
): FakePort {
  const progressListeners = new Set<(payload: TranslationProgress) => void>();
  const changedListeners = new Set<
    (payload: TranslationBlockChanged) => void
  >();
  const port: FakePort = {
    starts: 0,
    reads: 0,
    cancels: 0,
    retranslates: [],
    emitProgress(payload) {
      for (const listener of progressListeners) listener(payload);
    },
    emitBlockChanged(payload) {
      for (const listener of changedListeners) listener(payload);
    },
    getBlocks() {
      port.reads += 1;
      if (options.readCode !== undefined) {
        return Promise.resolve({ ok: false as const, code: options.readCode });
      }
      return Promise.resolve({
        ok: true as const,
        blocks: options.blocks ?? [],
      });
    },
    async startDocument() {
      port.starts += 1;
      if (options.startHold !== undefined) {
        await options.startHold;
      }
      if (options.startCode !== undefined) {
        return { ok: false as const, code: options.startCode };
      }
      return { ok: true as const, jobId: "job-1" };
    },
    cancelDocument() {
      port.cancels += 1;
      if (options.cancelCode !== undefined) {
        return Promise.resolve({
          ok: false as const,
          code: options.cancelCode,
        });
      }
      return Promise.resolve({ ok: true as const });
    },
    async retranslateBlock(input) {
      port.retranslates.push(input.sourceBlockId);
      if (options.retranslateHold !== undefined) {
        await options.retranslateHold;
      }
      return { ok: true as const };
    },
    onProgress(listener) {
      progressListeners.add(listener);
      return () => {
        progressListeners.delete(listener);
      };
    },
    onBlockChanged(listener) {
      changedListeners.add(listener);
      return () => {
        changedListeners.delete(listener);
      };
    },
  };
  return port;
}

function client(
  port: TranslationPort,
  over: Partial<ReaderClient> = {},
): ReaderClient {
  return {
    openDocument() {
      return Promise.resolve({ ok: true as const });
    },
    bind(id) {
      return Promise.resolve({
        ok: true as const,
        id,
        assetId: "asset",
        generation: 1,
      });
    },
    readPage(id, generation) {
      return Promise.resolve({
        ok: true as const,
        id,
        generation,
        progressPage: 1,
      });
    },
    writePage() {
      return Promise.resolve();
    },
    revoke() {
      return Promise.resolve();
    },
    readParseCapabilities() {
      return Promise.resolve({
        ok: true as const,
        state: "configured" as const,
      });
    },
    openPdf() {
      return Promise.resolve({
        pageCount: 3,
        paint: () => Promise.resolve(),
        cancel: () => undefined,
        close: () => Promise.resolve(),
      });
    },
    translation: port,
    ...over,
  };
}

function namedBlock(sourceBlockId: string, markdown: string): TranslationBlock {
  const base = block("current");
  const latest = {
    ...base.latest,
    sourceBlockId: sourceBlockId as TranslationBlock["latest"]["sourceBlockId"],
    markdown,
  };
  return {
    ...base,
    shown: latest,
    latest,
    doc:
      base.doc === null
        ? null
        : {
            ...base.doc,
            blocks: [
              {
                t: "paragraph",
                inline: [{ t: "text", v: markdown, src: { start: 0, end: 4 } }],
                src: { start: 0, end: 4 },
              },
            ],
          },
  };
}

function block(
  display: TranslationBlock["display"],
  failureKind: TranslationBlock["latest"]["failureKind"] = null,
): TranslationBlock {
  const src = { start: 0, end: 4 };
  const latest: TranslationBlock["latest"] = {
    documentId: "paper" as TranslationBlock["latest"]["documentId"],
    revisionId: "rev" as TranslationBlock["latest"]["revisionId"],
    sourceBlockId: "b1" as TranslationBlock["latest"]["sourceBlockId"],
    blockKind: "paragraph",
    version: 1,
    status: display === "never_succeeded" ? "failed" : "success",
    failureKind,
    markdown: display === "never_succeeded" ? null : "当前译文",
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "p", modelId: "m" },
    targetLang: "zh-CN",
    cacheKey: "k",
    formulaDigest: "d",
    check: { result: "passed", codes: [] },
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
  return {
    display,
    shown: display === "never_succeeded" ? null : latest,
    latest,
    doc:
      display === "never_succeeded"
        ? null
        : {
            fileId: null,
            title: "t",
            revision: "r1",
            truncated: false,
            headings: [],
            links: [],
            blocks: [
              {
                t: "paragraph",
                inline: [{ t: "text", v: "当前译文", src }],
                src,
              },
            ],
          },
    formulaMarks: [],
  };
}
