// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import type {
  ReaderClient,
  ReaderNav,
  TranslationPort,
} from "@oi/feature-reader/ui";
import type { DiagnosticsClient } from "@oi/feature-settings/ui";

import { ReaderTermsScreen } from "../src/renderer/reader-terms-screen.js";
import { SettingsScreen } from "../src/renderer/settings-screen.js";
import type {
  AiSettingsClient,
  EgressSettingsClient,
} from "../src/renderer/settings-client.js";
import type { EgressConsentRequired } from "../src/renderer/settings-oi.js";

const consent = {
  emit: undefined as ((payload: EgressConsentRequired) => void) | undefined,
};
const originalWidth = window.innerWidth;
const translationProgress = {
  emit: undefined as
    | ((payload: {
        documentId: string;
        jobId: string;
        step: "recognize" | "translate";
        done: number;
        total: number;
        unit: "pages" | "blocks";
      }) => void)
    | undefined,
};
const boundNav = { current: undefined as ReaderNav | undefined };

beforeAll(async () => {
  vi.stubGlobal("fetch", () => Promise.resolve({ ok: false }));
  Object.assign(window, { oi: shellOi() });
  await import("../src/renderer/shell.js");
});

afterEach(() => {
  cleanup();
  consent.emit = undefined;
  translationProgress.emit = undefined;
  boundNav.current = undefined;
  setViewport(originalWidth);
  Object.assign(window, { oi: shellOi() });
});

it("keeps the terms sidebar open when Escape dismisses the egress consent dialog", async () => {
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  await openTermsSidebar();
  act(() => {
    consent.emit?.(consentPayload());
  });
  expect(await screen.findByRole("dialog")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  expect(screen.getByRole("complementary", { name: "侧栏" })).toBeTruthy();
});

it("lets Escape leave the go-to-page field while the terms sidebar is open", async () => {
  render(
    createElement(ReaderTermsScreen, {
      id: "paper",
      title: "Paper",
      client: readerClient(),
      settingsOpen: false,
      onLeave: () => undefined,
      onBindLeave: () => undefined,
      onBindNav: () => undefined,
      onReportView: () => undefined,
      onOpenSettings: () => undefined,
      onOpenAiSettings: () => undefined,
      onOpenQaSettings: () => undefined,
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: /转到页码/ }));
  const field = await screen.findByRole("textbox", { name: /转到页码/ });
  field.focus();
  fireEvent.keyDown(field, { key: "Escape", bubbles: true });
  expect(screen.queryByRole("textbox", { name: /转到页码/ })).toBeNull();
  expect(screen.getByRole("button", { name: /转到页码/ })).toBeTruthy();
});

it("keeps the narrow overlay sidebar open when go-to-page handles Escape", async () => {
  await renderNarrowReader();
  await openGoToPageField();
  const field = screen.getByRole("textbox", { name: /转到页码/ });
  fireEvent.keyDown(field, { key: "Escape", bubbles: true });
  expect(screen.queryByRole("textbox", { name: /转到页码/ })).toBeNull();
  expect(screen.getByRole("button", { name: /转到页码/ })).toBeTruthy();
  expect(overlaySidebar()).toBeTruthy();
});

it("keeps the narrow overlay sidebar open when composing Escape leaves go-to-page", async () => {
  await renderNarrowReader();
  await openGoToPageField();
  const field = screen.getByRole("textbox", { name: /转到页码/ });
  fireEvent.keyDown(field, {
    key: "Escape",
    isComposing: true,
    bubbles: true,
  });
  expect(screen.queryByRole("textbox", { name: /转到页码/ })).toBeNull();
  expect(screen.getByRole("button", { name: /转到页码/ })).toBeTruthy();
  expect(overlaySidebar()).toBeTruthy();
});

it.each([1400, 900] as const)(
  "closes only the task popover on Escape at %ipx when the sidebar opened first",
  async (width) => {
    await renderReaderAt(width, { translation: true });
    await openSidebar();
    await openTaskPopover();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "翻译任务" })).toBeNull();
    expect(sidebar()).toBeTruthy();
  },
);

it("closes the selection toolbar before the sidebar when both are open", async () => {
  await renderReaderAt(1400);
  await openSidebar();
  selectText("Paper");
  expect(await screen.findByRole("toolbar")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("toolbar")).toBeNull();
  expect(sidebar()).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("complementary", { name: "侧栏" })).toBeNull();
});

it("switches the open sidebar to the terms tab from the view menu", async () => {
  await renderReaderAt(1400);
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  expect(await screen.findByRole("tab", { name: "笔记" })).toBeTruthy();
  window.dispatchEvent(new Event("oi-view-terms"));
  expect(sidebar()).toBeTruthy();
  expect(
    (await screen.findByRole("tab", { name: "术语" })).getAttribute(
      "aria-selected",
    ),
  ).toBe("true");
});

it("does not close the terms sidebar when Escape was already prevented", async () => {
  const consume = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
    }
  };
  window.addEventListener("keydown", consume, true);
  try {
    await renderReaderAt(1400);
    await openSidebar();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(sidebar()).toBeTruthy();
  } finally {
    window.removeEventListener("keydown", consume, true);
  }
});

it.each([1400, 900] as const)(
  "closes only the task popover on Escape at %ipx when the popover opened first",
  async (width) => {
    await renderReaderAt(width, { translation: true });
    await openTaskPopover();
    await openSidebar();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "翻译任务" })).toBeNull();
    expect(sidebar()).toBeTruthy();
  },
);

it.each([1400, 900] as const)(
  "closes only the task popover on Escape at %ipx while term detail stays open",
  async (width) => {
    readyTerm();
    await renderReaderAt(width, { translation: true });
    await openSidebar();
    fireEvent.click(await screen.findByText("attention"));
    expect(
      await screen.findByRole("button", { name: "全部术语" }),
    ).toBeTruthy();
    await openTaskPopover();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "翻译任务" })).toBeNull();
    expect(screen.getByRole("button", { name: "全部术语" })).toBeTruthy();
    expect(sidebar()).toBeTruthy();
  },
);

it("closes only the withdraw confirm dialog when Escape is pressed in settings", async () => {
  const onClose = vi.fn();
  render(
    createElement(SettingsScreen, {
      ai: idleAi(),
      egress: privacyEgress(),
      diagnostics: idleDiagnostics(),
      onClose,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  fireEvent.click(await screen.findByRole("button", { name: "撤回同意" }));
  expect(await screen.findByRole("dialog")).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { name: "隐私与数据" })).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});

async function openTermsSidebar(): Promise<void> {
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
}

async function renderNarrowReader(): Promise<void> {
  await renderReaderAt(900);
  await openSidebar();
}

async function renderReaderAt(
  width: number,
  over: { readonly translation?: boolean } = {},
): Promise<void> {
  setViewport(width);
  render(
    createElement(ReaderTermsScreen, {
      id: "paper",
      title: "Paper",
      client: readerClient(
        over.translation === true ? translationPort() : undefined,
      ),
      settingsOpen: false,
      onLeave: () => undefined,
      onBindLeave: () => undefined,
      onBindNav: (nav) => {
        boundNav.current = nav;
      },
      onReportView: () => undefined,
      onOpenSettings: () => undefined,
      onOpenAiSettings: () => undefined,
      onOpenQaSettings: () => undefined,
    }),
  );
  expect(await screen.findByRole("button", { name: /转到页码/ })).toBeTruthy();
  setViewport(width);
}

function selectText(text: string): void {
  const node = screen.getByText(text);
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
}

async function openSidebar(): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
}

async function openGoToPageField(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: /转到页码/ }));
  const field = await screen.findByRole("textbox", { name: /转到页码/ });
  field.focus();
}

async function openTaskPopover(): Promise<void> {
  boundNav.current?.viewContrast();
  await waitFor(() => {
    expect(translationProgress.emit).toBeTypeOf("function");
  });
  act(() => {
    translationProgress.emit?.({
      documentId: "paper",
      jobId: "job-translate",
      step: "translate",
      done: 1,
      total: 3,
      unit: "pages",
    });
  });
  fireEvent.click(await screen.findByRole("button", { name: "翻译 1 / 3 页" }));
  expect(await screen.findByRole("dialog", { name: "翻译任务" })).toBeTruthy();
}

function sidebar(): HTMLElement {
  return screen.getByRole("complementary", { name: "侧栏" });
}

function overlaySidebar(): HTMLElement {
  const node = sidebar();
  expect(node.getAttribute("data-sidebar-mode")).toBe("overlay");
  return node;
}

function setViewport(width: number): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
}

function readyTerm(): void {
  const host = window as unknown as {
    oi: { terms: Record<string, unknown> };
  };
  host.oi.terms = {
    ...shellOi().terms,
    get: () =>
      Promise.resolve({
        ok: true as const,
        value: {
          status: "ready" as const,
          extractorVersion: "1",
          terms: [
            {
              termId: "t1",
              surface: "attention",
              variants: [],
              translation: "注意力",
              keepOriginal: false,
              firstOccurrence: {
                page: 1,
                blockId: "b1",
                sourceBlockId: "sb1",
              },
              occurrences: 1,
              inGlossary: false,
              domain: null,
            },
          ],
        },
      }),
  };
}

function shellOi() {
  return {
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
      import: () => Promise.resolve({ ok: false, error: { code: "rejected" } }),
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
    terms: {
      get: () =>
        Promise.resolve({
          ok: true as const,
          value: { status: "idle", terms: [] },
        }),
      answerExtractionConsent: () =>
        Promise.resolve({
          ok: true as const,
          value: { status: "idle", terms: [] },
        }),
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
          value: {
            kind: "added" as const,
            entry: { source: "a", target: "b" },
          },
        }),
      updateGlossaryEntry: () =>
        Promise.resolve({
          ok: true as const,
          value: { source: "a", target: "b" },
        }),
      deleteGlossaryEntry: () =>
        Promise.resolve({
          ok: true as const,
          value: { deleted: true as const },
        }),
      onChanged: () => () => undefined,
    },
    settings: {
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
      onEgressConsentRequired: (
        listener: (payload: EgressConsentRequired) => void,
      ) => {
        consent.emit = listener;
        return () => {
          consent.emit = undefined;
        };
      },
    },
  };
}

function readerClient(translation?: TranslationPort): ReaderClient {
  return {
    openDocument: () => Promise.resolve({ ok: true }),
    readParseCapabilities: () =>
      Promise.resolve({ ok: true, state: "configured" }),
    bind: (id) =>
      Promise.resolve({
        ok: true,
        id,
        assetId: "asset",
        generation: 1,
      }),
    readPage: (id, generation) =>
      Promise.resolve({
        ok: true,
        id,
        generation,
        progressPage: 1,
      }),
    writePage: () => Promise.resolve(),
    revoke: () => Promise.resolve(),
    openPdf: () =>
      Promise.resolve({
        pageCount: 3,
        paint: () => Promise.resolve(),
        cancel: () => undefined,
        close: () => Promise.resolve(),
      }),
    ...(translation === undefined ? {} : { translation }),
  };
}

function translationPort(): TranslationPort {
  return {
    getBlocks: () => Promise.resolve({ ok: true, blocks: [] }),
    startDocument: () => Promise.resolve({ ok: true, jobId: "job-translate" }),
    cancelDocument: () => Promise.resolve({ ok: true }),
    retranslateBlock: () => Promise.resolve({ ok: true }),
    onProgress: (listener) => {
      translationProgress.emit = listener;
      return () => {
        translationProgress.emit = undefined;
      };
    },
    onBlockChanged: () => () => undefined,
  };
}

function consentPayload(): EgressConsentRequired {
  return {
    requestId: "req-1",
    vendorId: "acme",
    providerName: "Acme",
    isAddition: false,
    capabilities: [
      {
        id: "multimodal",
        name: "页面识别",
        sends: ["rendered_page_image"],
      },
    ],
  };
}

function privacyEgress(): EgressSettingsClient {
  return {
    readPromptEnabled: () =>
      Promise.resolve({ ok: true, value: { enabled: true } }),
    setPromptEnabled: (enabled) =>
      Promise.resolve({ ok: true, value: { enabled } }),
    listDestinations: () =>
      Promise.resolve({
        ok: true,
        value: [
          {
            vendorId: "acme",
            providerName: "Acme",
            capabilities: [
              {
                id: "multimodal",
                name: "页面识别",
                sends: ["rendered_page_image"],
                status: "granted",
              },
            ],
          },
        ],
      }),
    withdraw: (vendorId) => Promise.resolve({ ok: true, value: { vendorId } }),
  };
}

function idleAi(): AiSettingsClient {
  return {
    readStatus: () =>
      Promise.resolve({
        ok: true,
        value: { multimodal: "unconfigured", translation: "unconfigured" },
      }),
    save: () =>
      Promise.resolve({
        ok: false,
        error: { code: "handler_threw" },
      }),
  };
}

function idleDiagnostics(): DiagnosticsClient {
  return {
    readState: () =>
      Promise.resolve({
        ok: true,
        value: {
          debugEnabled: false,
          logName: "调试日志",
          revealLabel: "在文件管理器中显示",
        },
      }),
    setDebugMode: () =>
      Promise.resolve({ ok: true, value: { debugEnabled: false } }),
    clearLogs: () => Promise.resolve({ ok: true, value: { cleared: true } }),
    exportPack: () => Promise.resolve({ ok: true, value: { cancelled: true } }),
    revealLogs: () => Promise.resolve({ ok: true, value: { revealed: true } }),
  };
}
