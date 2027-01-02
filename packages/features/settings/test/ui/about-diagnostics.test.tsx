// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type {
  DebugModeChange,
  DiagnosticsClient,
  ExportPackResult,
  SettingsResult,
} from "../../src/ui/settings-client.js";
import { SettingsScreen } from "../../src/ui/settings-screen.js";

const PAPER = "/home/user/paper.pdf";
const INCLUDED =
  "包含：应用版本与平台摘要；设置摘要（无密钥）；用量/错误码计数；阶段耗时；相关哈希与长度。";
const EXCLUDED =
  "不包含：API 密钥与 Authorization；论文正文与译文全文；提示词；绝对路径。";

afterEach(() => {
  cleanup();
});

it("exports from 关于 with inline status and no preview", async () => {
  let finish: (result: SettingsResult<ExportPackResult>) => void = () =>
    undefined;
  const exportPack = vi.fn(
    () =>
      new Promise<SettingsResult<ExportPackResult>>((resolve) => {
        finish = resolve;
      }),
  );
  renderScreen({ exportPack });
  await openAbout();
  expect(screen.getByText(INCLUDED)).toBeTruthy();
  expect(screen.getByText(EXCLUDED)).toBeTruthy();
  const button = screen.getByRole("button", { name: "导出诊断包…" });
  expect(button.className).toContain("oi-settings-export");
  fireEvent.click(button);
  expect(screen.getByRole("button", { name: "正在打包…" }).className).toContain(
    "oi-settings-export",
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  finish({ ok: true, value: { fileName: "open-immerse-diagnostics.json" } });
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "✓ 已导出到 open-immerse-diagnostics.json",
  );
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.body.textContent).not.toContain(PAPER);
});

it("reports export failure as status", async () => {
  renderScreen({
    exportPack: () =>
      Promise.resolve({ ok: false, error: { code: "export_failed" } }),
  });
  await openAbout();
  fireEvent.click(screen.getByRole("button", { name: "导出诊断包…" }));
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "导出没有完成。",
  );
  expect(screen.queryByRole("alert")).toBeNull();
});

it("stays quiet when the save dialog is cancelled", async () => {
  renderScreen({
    exportPack: () => Promise.resolve({ ok: true, value: { cancelled: true } }),
  });
  await openAbout();
  fireEvent.click(screen.getByRole("button", { name: "导出诊断包…" }));
  await screen.findByRole("button", { name: "导出诊断包…" });
  expect(screen.getByRole("status").textContent).toBe("");
});

it("asks before turning debug mode off and keeps it on when dismissed", async () => {
  const setDebugMode = vi.fn((change: DebugModeChange) =>
    Promise.resolve({
      ok: true as const,
      value: { debugEnabled: change.enabled },
    }),
  );
  const onClose = vi.fn();
  renderScreen({ setDebugMode }, onClose);
  await openAbout();
  const toggle = await screen.findByRole("switch", { name: "调试模式" });
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(toggle);
  const keep = await screen.findByRole("button", { name: "保留" });
  expect(document.activeElement).toBe(keep);
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(setDebugMode).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(toggle);
  fireEvent.click(await screen.findByRole("button", { name: "保留" }));
  await waitFor(() => {
    expect(setDebugMode).toHaveBeenCalledWith({
      enabled: false,
      deleteFiles: false,
    });
  });
  expect(
    screen
      .getByRole("switch", { name: "调试模式" })
      .getAttribute("aria-checked"),
  ).toBe("false");
});

it("deletes debug logs only from the danger button", async () => {
  const setDebugMode = vi.fn((change: DebugModeChange) =>
    Promise.resolve({
      ok: true as const,
      value: { debugEnabled: change.enabled },
    }),
  );
  renderScreen({ setDebugMode });
  await openAbout();
  fireEvent.click(await screen.findByRole("switch", { name: "调试模式" }));
  fireEvent.click(await screen.findByRole("button", { name: "删除调试日志" }));
  await waitFor(() => {
    expect(setDebugMode).toHaveBeenCalledWith({
      enabled: false,
      deleteFiles: true,
    });
  });
  expect(setDebugMode).toHaveBeenCalledTimes(1);
});

it("confirms before clearing logs and ignores Escape", async () => {
  const clearLogs = vi.fn(() =>
    Promise.resolve({ ok: true as const, value: { cleared: true as const } }),
  );
  const onClose = vi.fn();
  renderScreen({ clearLogs }, onClose);
  await openAbout();
  fireEvent.click(await screen.findByRole("button", { name: "清空日志…" }));
  const cancel = await screen.findByRole("button", { name: "取消" });
  expect(document.activeElement).toBe(cancel);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(clearLogs).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "清空日志…" }));
  fireEvent.click(await screen.findByRole("button", { name: "清空日志" }));
  expect(clearLogs).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "调试日志已清空。",
  );
});

it("uses the seam label for the log folder and hides paths", async () => {
  const revealLogs = vi.fn(() =>
    Promise.resolve({ ok: false as const, error: { code: "not_found" } }),
  );
  renderScreen({ revealLogs });
  await openAbout();
  expect(await screen.findByText("调试日志")).toBeTruthy();
  const reveal = screen.getByRole("button", { name: "在访达中显示" });
  expect(reveal.className).toContain("oi-settings-reveal");
  expect(reveal.closest(".oi-settings-row")).toBeNull();
  expect(document.body.textContent).not.toContain("按 ARCH");
  fireEvent.click(reveal);
  expect(revealLogs).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "没有找到日志文件夹。",
  );
  expect(document.body.textContent).not.toContain(PAPER);
  expect(screen.queryByRole("button", { name: "帮助" })).toBeNull();
});

async function openAbout(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: "关于" }));
  await screen.findByRole("button", { name: "在访达中显示" });
}

function renderScreen(
  over: Partial<DiagnosticsClient> = {},
  onClose: () => void = () => undefined,
): void {
  render(
    <SettingsScreen
      client={{
        readStatus: () =>
          Promise.resolve({
            ok: true,
            value: {
              multimodal: "unconfigured",
              translation: "unconfigured",
              termExtraction: "unconfigured",
              qa: "unconfigured",
            },
          }),
        save: () =>
          Promise.resolve({ ok: true, value: { state: "configured" } }),
      }}
      diagnostics={diagnostics(over)}
      onClose={onClose}
    />,
  );
}

function diagnostics(over: Partial<DiagnosticsClient>): DiagnosticsClient {
  return {
    readState: () =>
      Promise.resolve({
        ok: true,
        value: {
          debugEnabled: true,
          logName: "调试日志",
          revealLabel: "在访达中显示",
        },
      }),
    setDebugMode: () =>
      Promise.resolve({ ok: true, value: { debugEnabled: true } }),
    clearLogs: () => Promise.resolve({ ok: true, value: { cleared: true } }),
    exportPack: () => Promise.resolve({ ok: true, value: { cancelled: true } }),
    revealLogs: () => Promise.resolve({ ok: true, value: { revealed: true } }),
    ...over,
  };
}
