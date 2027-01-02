// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement, useEffect, type ComponentProps } from "react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import {
  openSettingsEvent,
  returnLibraryEvent,
  viewBilingualEvent,
  viewOriginalEvent,
  viewTermsEvent,
  viewTranslationEvent,
} from "../src/renderer/shell-events.js";

const seen = vi.hoisted(() => ({
  mounts: 0,
  viewOriginal: 0,
  viewContrast: 0,
  viewTranslation: 0,
}));

const diag = vi.hoisted(() => {
  const tickMs = 50;
  const state = {
    startedAt: 0,
    ticks: 0,
    maxGap: 0,
    timer: undefined as number | undefined,
    watchOriginal: false,
    testOriginalGapMs: undefined as number | undefined,
  };
  function stage(name: string): void {
    const elapsed = String(Math.round(performance.now() - state.startedAt));
    const ticks = String(state.ticks);
    const maxGap = String(Math.round(state.maxGap));
    console.error(
      `oi-shell-stage ${name} ${elapsed} ticks ${ticks} maxGap ${maxGap}`,
    );
  }
  function stop(): void {
    if (state.timer !== undefined) {
      window.clearInterval(state.timer);
      state.timer = undefined;
    }
  }
  function start(): void {
    stop();
    state.ticks = 0;
    state.maxGap = 0;
    let last = performance.now();
    state.timer = window.setInterval(() => {
      const now = performance.now();
      const gap = now - last;
      last = now;
      state.ticks += 1;
      if (gap > state.maxGap) {
        state.maxGap = gap;
      }
    }, tickMs);
  }
  function recordOriginalGap(gapMs: number): void {
    if (state.watchOriginal) {
      state.testOriginalGapMs = gapMs;
    }
  }
  return { state, stage, start, stop, recordOriginalGap };
});

vi.mock("@oi/feature-reader/ui", async (importOriginal) => {
  const enteredAt = performance.now();
  diag.stage("mock-enter");
  const actual = await importOriginal<typeof import("@oi/feature-reader/ui")>();
  diag.recordOriginalGap(performance.now() - enteredAt);
  diag.stage("mock-after-original");
  function CountingReader(
    props: ComponentProps<typeof actual.ReaderScreen>,
  ): ReturnType<typeof actual.ReaderScreen> {
    useEffect(() => {
      seen.mounts += 1;
      return () => {
        seen.mounts -= 1;
      };
    }, []);
    return createElement(actual.ReaderScreen, {
      ...props,
      onBindNav(nav) {
        if (nav === undefined) {
          props.onBindNav?.(undefined);
          return;
        }
        props.onBindNav?.({
          ...nav,
          viewOriginal() {
            seen.viewOriginal += 1;
            nav.viewOriginal();
          },
          viewContrast() {
            seen.viewContrast += 1;
            nav.viewContrast();
          },
          viewTranslation() {
            seen.viewTranslation += 1;
            nav.viewTranslation();
          },
        });
      },
    });
  }
  diag.stage("mock-return");
  return { ...actual, ReaderScreen: CountingReader };
});

const viewEvents = [
  viewOriginalEvent,
  viewBilingualEvent,
  viewTranslationEvent,
] as const;

// This hook timeout is the importOriginal install budget, not the assertion
// budget. Run 47282412042 attempt 2 job 144876482201 measured
// mock-enter → mock-after-original at 5910ms, past this test's 5000ms clock.
// Run 47343202905 job 145076090128 stayed at mock-enter for the whole 20000ms.
beforeAll(async () => {
  vi.stubGlobal("fetch", () => Promise.resolve({ ok: false }));
  Object.assign(window, {
    oi: {
      ingest: {
        openDocument: () =>
          Promise.resolve({ ok: true, value: { jobId: "job" } }),
      },
      library: {
        list: () =>
          Promise.resolve({
            ok: true,
            value: [
              {
                id: "paper",
                title: "Paper",
                addedAt: "2026-01-01",
                openedAt: null,
              },
            ],
          }),
        bindReadingAsset: () =>
          Promise.resolve({
            ok: true,
            value: { id: "paper", assetId: "asset", generation: 1 },
          }),
        getProgressPage: () =>
          Promise.resolve({
            ok: true,
            value: { id: "paper", generation: 1, progressPage: 1 },
          }),
        setProgressPage: () => Promise.resolve({ ok: true }),
        revokeReadingAsset: () => Promise.resolve({ ok: true }),
        import: () =>
          Promise.resolve({ ok: false, error: { code: "rejected" } }),
        importDropped: () =>
          Promise.resolve({ ok: false, error: { code: "rejected" } }),
      },
      markdown: {
        listRecent: () => Promise.resolve({ ok: true, value: [] }),
        openFile: () =>
          Promise.resolve({ ok: false, error: { code: "cancelled" } }),
        close: () => Promise.resolve({ ok: true, value: {} }),
        readFile: () =>
          Promise.resolve({ ok: false, error: { code: "not_found" } }),
        removeRecent: () => Promise.resolve({ ok: true, value: {} }),
        revealInFolder: () => Promise.resolve({ ok: true, value: {} }),
        revealRecentInFolder: () => Promise.resolve({ ok: true, value: {} }),
        openExternal: () => Promise.resolve({ ok: true, value: {} }),
        onFileEvent: () => () => undefined,
      },
      translation: {
        getBlocks: () =>
          Promise.resolve({ ok: false, error: { code: "not_found" } }),
        startDocument: () =>
          Promise.resolve({
            ok: false,
            error: { code: "provider_not_configured" },
          }),
        cancelDocument: () =>
          Promise.resolve({ ok: true, value: { jobId: "job" } }),
        retranslateBlock: () =>
          Promise.resolve({ ok: false, error: { code: "rejected" } }),
        onProgress: () => () => undefined,
        onBlockChanged: () => () => undefined,
      },
      terms: idleTerms(),
      settings: idleSettings(),
    },
  });
  fixtureBits("installed");
  diag.state.startedAt = performance.now();
  diag.stage("before-warmup");
  await import("../src/renderer/shell.js");
  diag.stage("after-warmup");
}, 60000);

afterEach(() => {
  diag.stop();
  cleanup();
  seen.mounts = 0;
  seen.viewOriginal = 0;
  seen.viewContrast = 0;
  seen.viewTranslation = 0;
  diag.state.watchOriginal = false;
  diag.state.testOriginalGapMs = undefined;
  const host = window as unknown as {
    oi?: {
      terms?: unknown;
      shell?: unknown;
      markdown?: { listRecent: () => Promise<unknown> };
    };
  };
  if (host.oi !== undefined) {
    host.oi.terms = idleTerms();
    delete host.oi.shell;
    if (host.oi.markdown !== undefined) {
      host.oi.markdown.listRecent = () =>
        Promise.resolve({ ok: true, value: [] });
    }
  }
});

it("changes the open reader once per view event and ignores events after leave", async () => {
  diag.state.startedAt = performance.now();
  diag.start();
  try {
    diag.stage("before-import");
    fixtureBits("before-import");
    diag.state.watchOriginal = true;
    const { Shell } = await import("../src/renderer/shell.js");
    diag.state.watchOriginal = false;
    const originalGapMs = diag.state.testOriginalGapMs;
    if (originalGapMs !== undefined && originalGapMs >= 1000) {
      throw new Error(
        `importOriginal regression: mock-enter → mock-after-original took ${String(Math.round(originalGapMs))}ms inside the test`,
      );
    }
    diag.stage("after-import");
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    try {
      diag.stage("before-render");
      fixtureBits("before-render");
      const view = render(createElement(Shell));
      diag.stage("after-render");
      dispatchAll();
      expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
      expect(callCount()).toEqual([0, 0, 0]);
      diag.stage("before-library");
      const row = await screen.findByText("Paper");
      diag.stage("after-library");
      fireEvent.click(row);
      fireEvent.dblClick(row);
      diag.stage("before-reader");
      await screen.findByRole("heading", { name: "Paper" });
      diag.stage("after-reader");
      expect(seen.mounts).toBe(1);
      expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
      expect(document.querySelector(".oi-reader-back")).toBeNull();
      expect(
        document.querySelector(".oi-reader-bar")?.textContent,
      ).not.toContain("返回文献库");
      expect(screen.queryByRole("combobox", { name: "缩放" })).toBeNull();
      diag.stage("before-event-original");
      window.dispatchEvent(new Event(viewOriginalEvent));
      diag.stage("after-event-original");
      diag.stage("before-event-bilingual");
      window.dispatchEvent(new Event(viewBilingualEvent));
      diag.stage("after-event-bilingual");
      diag.stage("before-event-translation");
      window.dispatchEvent(new Event(viewTranslationEvent));
      diag.stage("after-event-translation");
      expect(callCount()).toEqual([1, 1, 1]);
      expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
      expect(screen.getByRole("heading", { name: "Paper" })).toBeTruthy();
      diag.stage("before-leave");
      window.dispatchEvent(new Event(returnLibraryEvent));
      diag.stage("after-leave");
      expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
      expect(seen.mounts).toBe(0);
      window.dispatchEvent(new Event(viewOriginalEvent));
      window.dispatchEvent(new Event(viewBilingualEvent));
      window.dispatchEvent(new Event(viewTranslationEvent));
      expect(callCount()).toEqual([1, 1, 1]);
      expect(seen.mounts).toBe(0);
      expect(screen.queryByRole("radiogroup", { name: "栏位" })).toBeNull();
      diag.stage("before-unmount");
      view.unmount();
      diag.stage("after-unmount");
      for (const name of viewEvents) {
        const added = add.mock.calls.filter((call) => call[0] === name).length;
        const removed = remove.mock.calls.filter(
          (call) => call[0] === name,
        ).length;
        expect(added).toBeGreaterThan(0);
        expect(removed).toBe(added);
      }
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  } finally {
    diag.stop();
  }
});

it("submits the read epoch and the next generation for each reported slot", async () => {
  const { createReaderViewReporter } = await import("../src/renderer/shell.js");
  const calls: unknown[] = [];
  const report = createReaderViewReporter(() => ({
    reportViewMenu(input: {
      readonly op: string;
      readonly generation?: number;
    }) {
      calls.push(input);
      if (input.op === "read") {
        return Promise.resolve({ ok: true as const, value: { epoch: 7 } });
      }
      if (input.generation === 1) {
        return Promise.resolve({
          ok: false as const,
          error: { code: "rejected" },
        });
      }
      return Promise.resolve({ ok: true as const, value: { epoch: 7 } });
    },
  }));
  report("original");
  report("contrast");
  createReaderViewReporter(() => undefined)("translation");
  await settled();
  expect(calls).toEqual([
    { op: "read" },
    { op: "submit", mode: "original", epoch: 7, generation: 1 },
    { op: "read" },
    { op: "submit", mode: "contrast", epoch: 7, generation: 2 },
  ]);
  const failed: unknown[] = [];
  const rejected = createReaderViewReporter(() => ({
    reportViewMenu(input: unknown) {
      failed.push(input);
      return Promise.resolve({
        ok: false as const,
        error: { code: "rejected" },
      });
    },
  }));
  rejected("translation");
  await settled();
  expect(failed).toEqual([{ op: "read" }]);
});

it("keeps a single invoke in flight when another slot is reported before the read settles", async () => {
  const { createReaderViewReporter } = await import("../src/renderer/shell.js");
  const calls: unknown[] = [];
  let reads = 0;
  let finishFirstRead:
    | ((value: { ok: true; value: { epoch: number } }) => void)
    | undefined;
  const report = createReaderViewReporter(() => ({
    reportViewMenu(input: { readonly op: string }) {
      calls.push(input);
      if (input.op !== "read") {
        return Promise.resolve({ ok: true as const, value: { epoch: 3 } });
      }
      reads += 1;
      if (reads > 1) {
        return Promise.resolve({ ok: true as const, value: { epoch: 3 } });
      }
      return new Promise<{ ok: true; value: { epoch: number } }>((resolve) => {
        finishFirstRead = resolve;
      });
    },
  }));
  report("original");
  report("contrast");
  report("translation");
  await settled();
  expect(calls).toEqual([{ op: "read" }]);
  if (finishFirstRead === undefined) throw new Error("read");
  finishFirstRead({ ok: true, value: { epoch: 3 } });
  await settled();
});

it("does not send another invoke when submit fails and no newer slot is reported", async () => {
  const { createReaderViewReporter } = await import("../src/renderer/shell.js");
  const calls: unknown[] = [];
  const report = createReaderViewReporter(() => ({
    reportViewMenu(input: { readonly op: string }) {
      calls.push(input);
      if (input.op === "read") {
        return Promise.resolve({ ok: true as const, value: { epoch: 4 } });
      }
      return Promise.resolve({
        ok: false as const,
        error: { code: "rejected" },
      });
    },
  }));
  report("original");
  await settled();
  await settled();
  expect(calls).toEqual([
    { op: "read" },
    { op: "submit", mode: "original", epoch: 4, generation: 1 },
  ]);
});

it("toggles the same terms sidebar from the toolbar and the view menu", async () => {
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  expect(screen.queryByRole("button", { name: "侧栏" })).toBeNull();
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(screen.queryByRole("complementary", { name: "侧栏" })).toBeNull();
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  const toggle = await screen.findByRole("button", { name: "侧栏" });
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(toggle);
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
  expect(
    (await screen.findByRole("tab", { name: "术语" })).getAttribute(
      "aria-selected",
    ),
  ).toBe("true");
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
  window.dispatchEvent(new Event(returnLibraryEvent));
  expect(screen.queryByRole("button", { name: "侧栏" })).toBeNull();
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(screen.queryByRole("complementary", { name: "侧栏" })).toBeNull();
});

it("keeps F6 inside an open terms consent dialog", async () => {
  const host = window as unknown as {
    oi: { terms: ReturnType<typeof idleTerms> };
  };
  host.oi.terms = idleTerms({
    status: "needs_consent",
    quote: {
      vendorId: "acme",
      model: "m1",
      sends: "text_layer_only",
      estRequests: 1,
      estTokens: 10,
      estCost: "unknown",
      perPaperCap: null,
      monthRemaining: null,
      wouldExceed: null,
    },
    terms: [],
  });
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  const dialog = await screen.findByRole("dialog");
  const cancel = screen.getByRole("button", { name: "取消" });
  cancel.focus();
  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "F6", bubbles: true }),
  );
  expect(dialog.contains(document.activeElement)).toBe(true);
});

it("opens 设置 › AI 服务 from the terms sidebar", async () => {
  const host = window as unknown as {
    oi: { terms: ReturnType<typeof idleTerms> };
  };
  host.oi.terms = idleTerms({ status: "not_configured", terms: [] });
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  fireEvent.click(await screen.findByRole("button", { name: "去设置" }));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
});

it("cancels extraction from the terms sidebar", async () => {
  const cancelled: unknown[] = [];
  const listeners = new Set<
    (payload: {
      readonly documentId: string;
      readonly state: Record<string, unknown>;
    }) => void
  >();
  const host = window as unknown as {
    oi: { terms: Record<string, unknown> };
  };
  host.oi.terms = {
    ...idleTerms({
      status: "extracting",
      jobId: "job-9",
      pagesDone: 0,
      pagesTotal: 2,
      spent: "unknown",
      terms: [],
    }),
    cancelExtraction: (input: unknown) => {
      cancelled.push(input);
      const declined = { status: "declined" as const, terms: [] };
      for (const listener of listeners) {
        listener({ documentId: "paper", state: declined });
      }
      return Promise.resolve({ ok: true as const, value: declined });
    },
    onChanged: (
      listener: (payload: {
        readonly documentId: string;
        readonly state: Record<string, unknown>;
      }) => void,
    ) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  fireEvent.click(await screen.findByRole("button", { name: "取消抽取" }));
  await settled();
  expect(cancelled).toEqual([{ documentId: "paper", jobId: "job-9" }]);
  expect(await screen.findByText(/还没有抽取术语/)).toBeTruthy();
});

it("shows an error when cancelling extraction fails", async () => {
  const host = window as unknown as {
    oi: { terms: Record<string, unknown> };
  };
  host.oi.terms = {
    ...idleTerms({
      status: "extracting",
      jobId: "job-9",
      pagesDone: 0,
      pagesTotal: 2,
      spent: "unknown",
      terms: [],
    }),
    cancelExtraction: () =>
      Promise.resolve({
        ok: false as const,
        error: { code: "handler_threw" },
      }),
  };
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  fireEvent.click(await screen.findByRole("button", { name: "取消抽取" }));
  expect(await screen.findByText("没有取消抽取")).toBeTruthy();
});

it("returns from term detail on Escape without closing the sidebar", async () => {
  const host = window as unknown as {
    oi: { terms: ReturnType<typeof idleTerms> };
  };
  host.oi.terms = idleTerms({
    status: "ready",
    extractorVersion: "1",
    terms: [
      {
        termId: "t1",
        surface: "attention",
        variants: [],
        translation: "注意力",
        keepOriginal: false,
        firstOccurrence: { page: 1, blockId: "b1", sourceBlockId: "sb1" },
        occurrences: 1,
        inGlossary: false,
        domain: null,
      },
    ],
  });
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  fireEvent.click(await screen.findByText("attention"));
  const back = await screen.findByRole("button", { name: "全部术语" });
  back.focus();
  fireEvent.keyDown(back, { key: "Escape", bubbles: true });
  expect(screen.queryByRole("button", { name: "全部术语" })).toBeNull();
  expect(screen.getByRole("complementary", { name: "侧栏" })).toBeTruthy();
});

it("closes the terms sidebar on Escape without reopening it", async () => {
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  const sidebar = await screen.findByRole("complementary", { name: "侧栏" });
  sidebar.focus();
  fireEvent.keyDown(sidebar, { key: "Escape", bubbles: true });
  expect(screen.queryByRole("complementary", { name: "侧栏" })).toBeNull();
});

it("keeps the narrow terms sidebar open while typing or composing", async () => {
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  const filter = await screen.findByLabelText("筛选术语");
  filter.focus();
  fireEvent.keyDown(filter, { key: "Escape", bubbles: true });
  expect(screen.getByRole("complementary", { name: "侧栏" })).toBeTruthy();
  fireEvent.keyDown(filter, {
    key: "Escape",
    bubbles: true,
    isComposing: true,
  });
  expect(screen.getByRole("complementary", { name: "侧栏" })).toBeTruthy();
});

it("closes settings with Escape while the narrow terms sidebar is open", async () => {
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  window.dispatchEvent(new Event(openSettingsEvent));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("heading", { name: "AI 服务" })).toBeNull();
  expect(
    screen.getByRole("complementary", { name: "侧栏", hidden: true }),
  ).toBeTruthy();
});

it("reloads terms after returning from AI settings", async () => {
  let status: Record<string, unknown> = { status: "not_configured", terms: [] };
  const host = window as unknown as {
    oi: { terms: ReturnType<typeof idleTerms> };
  };
  host.oi.terms = {
    ...idleTerms(),
    get: () => Promise.resolve({ ok: true as const, value: status }),
  };
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  expect(await screen.findByText(/还没有选术语抽取服务/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "去设置" }));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  status = {
    status: "needs_consent",
    quote: {
      vendorId: "acme",
      model: "m1",
      sends: "text_layer_only",
      estRequests: 1,
      estTokens: 10,
      estCost: "unknown",
      perPaperCap: null,
      monthRemaining: null,
      wouldExceed: null,
    },
    terms: [],
  };
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  expect(await screen.findByRole("button", { name: "本次同意" })).toBeTruthy();
});

it("reports view-menu none after leaving the PDF reader", async () => {
  const modes: string[] = [];
  const host = window as unknown as {
    oi: {
      shell?: {
        reportViewMenu: (input: {
          readonly op: string;
          readonly mode?: string;
        }) => Promise<{ ok: true; value: { epoch: number } }>;
      };
    };
  };
  host.oi.shell = {
    reportViewMenu(input) {
      if (input.op === "submit" && input.mode !== undefined) {
        modes.push(input.mode);
      }
      return Promise.resolve({ ok: true as const, value: { epoch: 1 } });
    },
  };
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  await screen.findByRole("button", { name: "侧栏" });
  await settled();
  expect(modes.at(-1)).not.toBe("none");
  window.dispatchEvent(new Event(returnLibraryEvent));
  await screen.findByText("Paper");
  await settled();
  expect(modes.at(-1)).toBe("none");
  fireEvent.click(screen.getByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  await screen.findByRole("button", { name: "侧栏" });
  await settled();
  expect(modes.at(-1)).not.toBe("none");
  window.dispatchEvent(new Event(openSettingsEvent));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  await settled();
  expect(modes.at(-1)).toBe("none");
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  await screen.findByRole("button", { name: "侧栏" });
  await settled();
  expect(modes.at(-1)).not.toBe("none");
});

it("does not open the terms sidebar while settings cover the PDF reader", async () => {
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  await screen.findByRole("button", { name: "侧栏" });
  window.dispatchEvent(new Event(openSettingsEvent));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  window.dispatchEvent(new Event(viewTermsEvent));
  expect(
    screen.queryByRole("complementary", { name: "侧栏", hidden: true }),
  ).toBeNull();
});

async function settled(): Promise<void> {
  for (let turn = 0; turn < 12; turn += 1) {
    await Promise.resolve();
  }
}

function fixtureBits(place: string): void {
  const host = window as unknown as {
    oi?: { library?: object; ingest?: object };
  };
  const oi = host.oi;
  const library = oi?.library;
  const ingest = oi?.ingest;
  const fetchFn = globalThis.fetch;
  const libCount = library === undefined ? 0 : Object.keys(library).length;
  const ingestCount = ingest === undefined ? 0 : Object.keys(ingest).length;
  console.error(
    `oi-shell-fixture ${place} fetchFn=${String(typeof fetchFn === "function")} fetchMock=${String(vi.isMockFunction(fetchFn))} oi=${String(oi !== undefined)} lib=${String(libCount)} ingest=${String(ingestCount)}`,
  );
}

function callCount(): readonly [number, number, number] {
  return [seen.viewOriginal, seen.viewContrast, seen.viewTranslation];
}

function dispatchAll(): void {
  for (const name of viewEvents) window.dispatchEvent(new Event(name));
}

function idleTerms(
  state: Record<string, unknown> = { status: "idle", terms: [] },
) {
  return {
    get: () => Promise.resolve({ ok: true as const, value: state }),
    answerExtractionConsent: () =>
      Promise.resolve({ ok: true as const, value: state }),
    retry: () =>
      Promise.resolve({ ok: true as const, value: { jobId: "job-1" } }),
    cancelExtraction: () =>
      Promise.resolve({
        ok: true as const,
        value: { status: "declined" as const, terms: [] },
      }),
    listGlossary: () => Promise.resolve({ ok: true as const, value: [] }),
    addGlossaryEntry: () =>
      Promise.resolve({
        ok: true as const,
        value: { kind: "added" as const, entry: { source: "a", target: "b" } },
      }),
    updateGlossaryEntry: () =>
      Promise.resolve({
        ok: true as const,
        value: { source: "a", target: "b" },
      }),
    deleteGlossaryEntry: () =>
      Promise.resolve({ ok: true as const, value: { deleted: true as const } }),
    onChanged: () => () => undefined,
  };
}

function idleSettings() {
  return {
    getAiServiceStatus: () =>
      Promise.resolve({
        ok: true as const,
        value: {
          multimodal: "unconfigured" as const,
          translation: "unconfigured" as const,
        },
      }),
    saveAiService: () =>
      Promise.resolve({
        ok: false as const,
        error: { code: "handler_threw" },
      }),
    getEgressPromptEnabled: () =>
      Promise.resolve({ ok: true as const, value: { enabled: true } }),
    setEgressPromptEnabled: () =>
      Promise.resolve({ ok: true as const, value: { enabled: true } }),
    listEgressDestinations: () =>
      Promise.resolve({ ok: true as const, value: [] }),
    withdrawEgressConsent: () =>
      Promise.resolve({ ok: true as const, value: { vendorId: "acme" } }),
    answerEgressConsent: () =>
      Promise.resolve({ ok: true as const, value: { vendorId: "acme" } }),
    onEgressConsentRequired: () => () => undefined,
  };
}
