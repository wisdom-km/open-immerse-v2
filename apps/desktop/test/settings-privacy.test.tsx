// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { DiagnosticsClient } from "@oi/feature-settings/ui";

import { SettingsScreen } from "../src/renderer/settings-screen.js";
import type {
  AiSettingsClient,
  EgressSettingsClient,
} from "../src/renderer/settings-client.js";
import type { EgressDestination } from "../src/renderer/settings-oi.js";

afterEach(() => {
  cleanup();
});

it("reads the prompt switch and destinations on mount", async () => {
  const readPromptEnabled = vi.fn(() =>
    Promise.resolve({ ok: true as const, value: { enabled: true } }),
  );
  const listDestinations = vi.fn(() =>
    Promise.resolve({ ok: true as const, value: [grantedVendor()] }),
  );
  renderPrivacy({ readPromptEnabled, listDestinations });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const toggle = await screen.findByRole("switch", { name: "外发前询问" });
  await screen.findByText("开");
  expect(toggle.getAttribute("aria-checked")).toBe("true");
  expect(
    screen.getByText("开：发送数据前先问你。关：不再询问，直接发送。"),
  ).toBeTruthy();
  expect(screen.getByText("不会上传原 PDF 文件")).toBeTruthy();
  expect(screen.getByText("Acme")).toBeTruthy();
  expect(screen.getByText("服务商标识：acme")).toBeTruthy();
  expect(screen.getByText("已同意")).toBeTruthy();
  expect(readPromptEnabled).toHaveBeenCalledTimes(1);
  expect(listDestinations).toHaveBeenCalledTimes(1);
});

it("turns the prompt on immediately and confirms before turning it off", async () => {
  let enabled = false;
  const setPromptEnabled = vi.fn((next: boolean) => {
    enabled = next;
    return Promise.resolve({ ok: true as const, value: { enabled: next } });
  });
  renderPrivacy({
    readPromptEnabled: () =>
      Promise.resolve({ ok: true as const, value: { enabled } }),
    setPromptEnabled,
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const toggle = await screen.findByRole("switch", { name: "外发前询问" });
  expect(await screen.findByText("关")).toBeTruthy();
  expect(toggle.textContent).toBe("关");
  fireEvent.click(toggle);
  expect(
    await screen.findByRole("switch", { name: "外发前询问" }),
  ).toHaveProperty("textContent", "开");
  expect(setPromptEnabled).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole("switch", { name: "外发前询问" }));
  const keep = await screen.findByRole("button", { name: "保持开启" });
  expect(document.activeElement).toBe(keep);
  expect(setPromptEnabled).toHaveBeenCalledTimes(1);
  fireEvent.click(keep);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("switch", { name: "外发前询问" }).textContent).toBe(
    "开",
  );
  fireEvent.click(screen.getByRole("switch", { name: "外发前询问" }));
  fireEvent.click(await screen.findByRole("button", { name: "关闭询问" }));
  expect(
    await screen.findByRole("switch", { name: "外发前询问" }),
  ).toHaveProperty("textContent", "关");
  expect(setPromptEnabled).toHaveBeenLastCalledWith(false);
});

it("confirms withdraw with default focus on cancel and reports consent_not_granted", async () => {
  const withdraw = vi.fn(() =>
    Promise.resolve({
      ok: false as const,
      error: { code: "consent_not_granted" },
    }),
  );
  const listDestinations = vi.fn(() =>
    Promise.resolve({
      ok: true as const,
      value: withdraw.mock.calls.length === 0 ? [grantedVendor()] : [],
    }),
  );
  renderPrivacy({
    listDestinations,
    withdraw,
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  fireEvent.click(await screen.findByRole("button", { name: "撤回同意" }));
  const cancel = await screen.findByRole("button", { name: "取消" });
  expect(document.activeElement).toBe(cancel);
  fireEvent.click(cancel);
  expect(withdraw).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "撤回同意" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "撤回同意" }));
  expect(await screen.findByText("还没有服务商收到过数据")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe(
    "该服务商没有已同意的记录",
  );
  expect(withdraw).toHaveBeenCalledWith("acme");
  expect(screen.queryByText("已同意")).toBeNull();
  expect(listDestinations.mock.calls.length).toBeGreaterThan(1);
});

it("shows 读取中 and disables the switch while the prompt is unread", async () => {
  let resolvePrompt:
    | ((value: { ok: true; value: { enabled: true } }) => void)
    | undefined;
  renderPrivacy({
    readPromptEnabled: () =>
      new Promise((resolve) => {
        resolvePrompt = resolve;
      }),
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const toggle = await screen.findByRole("switch", { name: "外发前询问" });
  expect(toggle.textContent).toBe("读取中");
  expect(toggle.textContent).not.toBe("关");
  expect(toggle).toHaveProperty("disabled", true);
  expect(toggle.getAttribute("aria-checked")).toBe("mixed");
  resolvePrompt?.({ ok: true, value: { enabled: true } });
  expect(await screen.findByText("开")).toBeTruthy();
  expect(toggle).toHaveProperty("disabled", false);
});

it("keeps the switch unknown and disabled when the prompt read fails", async () => {
  renderPrivacy({
    readPromptEnabled: () =>
      Promise.resolve({
        ok: false as const,
        error: { code: "handler_threw" },
      }),
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const toggle = await screen.findByRole("switch", { name: "外发前询问" });
  expect(await screen.findByText("未读取")).toBeTruthy();
  expect(toggle.textContent).toBe("未读取");
  expect(toggle.textContent).not.toBe("关");
  expect(toggle).toHaveProperty("disabled", true);
  expect(screen.getByRole("alert").textContent).toBe("隐私设置没有读到。");
});

it("does not show the empty destination copy when the list read fails", async () => {
  renderPrivacy({
    listDestinations: () =>
      Promise.resolve({
        ok: false as const,
        error: { code: "handler_threw" },
      }),
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "隐私设置没有读到。",
  );
  expect(screen.queryByText("还没有服务商收到过数据")).toBeNull();
});

it("shows qa context on the privacy destinations list", async () => {
  renderPrivacy({
    listDestinations: () =>
      Promise.resolve({ ok: true as const, value: [qaVendor()] }),
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const row = await screen.findByText("问答");
  const item = row.closest("li");
  expect(item?.textContent).toContain("问答");
  expect(item?.textContent).toContain("问答上下文");
  expect(item?.textContent).toContain("已同意");
});

it("shows term-extraction consent and withdraws it from 数据去向", async () => {
  const withdraw = vi.fn((vendorId: string) =>
    Promise.resolve({ ok: true as const, value: { vendorId } }),
  );
  const listDestinations = vi.fn(() =>
    Promise.resolve({
      ok: true as const,
      value:
        withdraw.mock.calls.length === 0
          ? [termVendor()]
          : ([] as EgressDestination[]),
    }),
  );
  renderPrivacy({ listDestinations, withdraw });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const row = await screen.findByText("术语抽取");
  const item = row.closest("li");
  expect(item?.textContent).toContain("术语抽取");
  expect(item?.textContent).toContain("只发文字层文本");
  expect(item?.textContent).toContain("已同意");
  expect(screen.queryByRole("link")).toBeNull();
  expect(document.body.textContent).not.toContain("预算");
  fireEvent.click(screen.getByRole("button", { name: "撤回同意" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "撤回同意" }));
  expect(await screen.findByText("已撤回")).toBeTruthy();
  expect(withdraw).toHaveBeenCalledWith("acme");
});

it("separates capability name, sends, and status in the destination list", async () => {
  renderPrivacy({
    listDestinations: () =>
      Promise.resolve({ ok: true as const, value: [grantedVendor()] }),
  });
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  const row = await screen.findByText("页面识别");
  const item = row.closest("li");
  expect(item?.textContent).toContain("页面识别");
  expect(item?.textContent).toContain("·");
  expect(item?.textContent).toContain("我们渲染的页面图");
  expect(item?.textContent).toContain("已同意");
});

function renderPrivacy(over: Partial<EgressSettingsClient> = {}): void {
  render(
    <SettingsScreen
      ai={idleAi()}
      egress={egressClient(over)}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
}

function grantedVendor(): EgressDestination {
  return {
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
  };
}

function qaVendor(): EgressDestination {
  return {
    vendorId: "acme",
    providerName: "Acme",
    capabilities: [
      {
        id: "qa",
        name: "问答",
        sends: ["qa_context"],
        status: "granted",
      },
    ],
  };
}

function termVendor(): EgressDestination {
  return {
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
  };
}

function egressClient(
  over: Partial<EgressSettingsClient>,
): EgressSettingsClient {
  return {
    readPromptEnabled: () =>
      Promise.resolve({ ok: true, value: { enabled: true } }),
    setPromptEnabled: (enabled) =>
      Promise.resolve({ ok: true, value: { enabled } }),
    listDestinations: () => Promise.resolve({ ok: true, value: [] }),
    withdraw: (vendorId) => Promise.resolve({ ok: true, value: { vendorId } }),
    ...over,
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
        ok: true,
        value: {
          capability: "multimodal",
          vendorId: "acme",
          format: "openai-chat",
          baseUrl: "https://example.test",
          modelId: "vision",
          allowedHosts: ["example.test"],
        },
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
