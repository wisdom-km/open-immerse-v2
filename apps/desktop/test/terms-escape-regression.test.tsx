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

import type { ReaderClient } from "@oi/feature-reader/ui";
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

beforeAll(async () => {
  vi.stubGlobal("fetch", () => Promise.resolve({ ok: false }));
  Object.assign(window, { oi: shellOi() });
  await import("../src/renderer/shell.js");
});

afterEach(() => {
  cleanup();
  consent.emit = undefined;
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
    }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "术语" }));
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
  fireEvent.click(await screen.findByRole("button", { name: "术语" }));
  expect(
    await screen.findByRole("complementary", { name: "侧栏" }),
  ).toBeTruthy();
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

function readerClient(): ReaderClient {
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
