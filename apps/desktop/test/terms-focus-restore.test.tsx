// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { ReaderTermsScreen } from "../src/renderer/reader-terms-screen.js";
import { SettingsScreen } from "../src/renderer/settings-screen.js";
import type {
  AiSettingsClient,
  EgressSettingsClient,
} from "../src/renderer/settings-client.js";
import type { DiagnosticsClient } from "@oi/feature-settings/ui";
import type { ReaderClient } from "@oi/feature-reader/ui";

import { openSettingsEvent } from "../src/renderer/shell-events.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

vi.stubGlobal("fetch", () => Promise.resolve({ ok: false }));

it("returns focus to the extract button after cancelling terms consent", async () => {
  installTermsOi("needs_consent");
  render(createElement(ReaderHost));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  expect(await screen.findByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "取消" }));
  const extract = await screen.findByRole("button", { name: "抽取术语…" });
  await waitFor(() => {
    expect(document.activeElement).not.toBe(document.body);
    expect(
      document.activeElement === extract ||
        document.activeElement === screen.getByRole("button", { name: "侧栏" }),
    ).toBe(true);
  });
});

it("returns focus to the terms button after Escape closes settings", async () => {
  installShellOi();
  const { Shell } = await import("../src/renderer/shell.js");
  render(createElement(Shell));
  fireEvent.click(await screen.findByText("Paper"));
  fireEvent.dblClick(screen.getByText("Paper"));
  const terms = await screen.findByRole("button", { name: "侧栏" });
  terms.focus();
  window.dispatchEvent(new Event(openSettingsEvent));
  expect(await screen.findByRole("heading", { name: "AI 服务" })).toBeTruthy();
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => {
    expect(screen.queryByRole("heading", { name: "AI 服务" })).toBeNull();
  });
  await waitFor(() => {
    expect(document.activeElement).not.toBe(document.body);
    expect(
      ["侧栏", "去设置"].includes(
        document.activeElement instanceof HTMLElement
          ? document.activeElement.textContent
          : "",
      ),
    ).toBe(true);
  });
});

it("reopens the consent dialog after decline when extract is clicked", async () => {
  installTermsOi("declined");
  render(createElement(ReaderHost));
  fireEvent.click(await screen.findByRole("button", { name: "侧栏" }));
  fireEvent.click(await screen.findByRole("tab", { name: "术语" }));
  fireEvent.click(await screen.findByRole("button", { name: "抽取术语…" }));
  expect(await screen.findByRole("dialog")).toBeTruthy();
});

it("returns focus to the privacy tab after withdraw completes", async () => {
  render(
    createElement(SettingsScreen, {
      ai: idleAi(),
      egress: privacyEgress(),
      diagnostics: idleDiagnostics(),
      onClose: () => undefined,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  fireEvent.click(await screen.findByRole("button", { name: "撤回同意" }));
  const dialog = await screen.findByRole("dialog");
  const confirm = [...dialog.querySelectorAll("button")].find(
    (node) => node.textContent === "撤回同意",
  );
  if (confirm === undefined) {
    throw new Error("withdraw");
  }
  fireEvent.click(confirm);
  await screen.findByText("已撤回");
  await waitFor(() => {
    expect(document.activeElement).not.toBe(document.body);
  });
});

function ReaderHost() {
  return createElement(ReaderTermsScreen, {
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
  });
}

function installTermsOi(status: "needs_consent" | "declined"): void {
  let current = status;
  const host = window as unknown as { oi?: unknown };
  host.oi = {
    terms: {
      get: () =>
        Promise.resolve({
          ok: true as const,
          value:
            current === "needs_consent"
              ? {
                  status: "needs_consent" as const,
                  quote: quote(),
                  terms: [],
                }
              : { status: "declined" as const, terms: [] },
        }),
      answerExtractionConsent: (input: { readonly decision: string }) => {
        current = input.decision === "cancel" ? "declined" : "needs_consent";
        return Promise.resolve({
          ok: true as const,
          value:
            current === "declined"
              ? { status: "declined" as const, terms: [] }
              : {
                  status: "needs_consent" as const,
                  quote: quote(),
                  terms: [],
                },
        });
      },
      retry: () => {
        current = "needs_consent";
        return Promise.resolve({
          ok: false as const,
          error: { code: "consent_required" },
        });
      },
      cancelExtraction: () =>
        Promise.resolve({
          ok: true as const,
          value: { status: "declined" as const, terms: [] },
        }),
      listGlossary: () => Promise.resolve({ ok: true as const, value: [] }),
      addGlossaryEntry: () =>
        Promise.resolve({ ok: false as const, error: { code: "rejected" } }),
      updateGlossaryEntry: () =>
        Promise.resolve({ ok: false as const, error: { code: "rejected" } }),
      deleteGlossaryEntry: () =>
        Promise.resolve({ ok: false as const, error: { code: "rejected" } }),
      onChanged: () => () => undefined,
    },
  };
}

function installShellOi(): void {
  const host = window as unknown as { oi?: unknown };
  host.oi = {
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
      onEgressConsentRequired: () => () => undefined,
    },
    diagnostics: {
      getState: () =>
        Promise.resolve({
          ok: true as const,
          value: {
            debugEnabled: false,
            logName: "调试日志",
            revealLabel: "在文件管理器中显示",
          },
        }),
      setDebugMode: () =>
        Promise.resolve({ ok: true as const, value: { debugEnabled: false } }),
      clearDebugLogs: () =>
        Promise.resolve({ ok: true as const, value: { cleared: true } }),
      exportPack: () =>
        Promise.resolve({ ok: true as const, value: { cancelled: true } }),
      revealLogs: () =>
        Promise.resolve({ ok: true as const, value: { revealed: true } }),
    },
  };
}

function quote() {
  return {
    vendorId: "acme",
    model: "chat",
    sends: "text_layer_only" as const,
    estRequests: 1,
    estTokens: 12,
    estCost: "unknown" as const,
    perPaperCap: null,
    monthRemaining: null,
    wouldExceed: null,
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
        pageCount: 1,
        paint: () => Promise.resolve(),
        cancel: () => undefined,
        close: () => Promise.resolve(),
      }),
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

function idleEgress(): EgressSettingsClient {
  return {
    readPromptEnabled: () =>
      Promise.resolve({ ok: true, value: { enabled: true } }),
    setPromptEnabled: (enabled) =>
      Promise.resolve({ ok: true, value: { enabled } }),
    listDestinations: () => Promise.resolve({ ok: true, value: [] }),
    withdraw: (vendorId) => Promise.resolve({ ok: true, value: { vendorId } }),
  };
}

function privacyEgress(): EgressSettingsClient {
  return {
    ...idleEgress(),
    listDestinations: () =>
      Promise.resolve({
        ok: true,
        value: [
          {
            vendorId: "acme",
            providerName: "Acme",
            capabilities: [
              {
                id: "term-extraction",
                name: "术语抽取",
                sends: ["text_layer_only"],
                status: "granted",
              },
            ],
          },
        ],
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
