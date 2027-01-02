// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import path from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { DiagnosticsClient } from "@oi/feature-settings/ui";

import { SettingsScreen } from "../src/renderer/settings-screen.js";
import type {
  AiSettingsClient,
  EgressSettingsClient,
} from "../src/renderer/settings-client.js";
import type { AiServiceDraft } from "../src/renderer/settings-oi.js";

const SECRET = "oitest_ai_service_key";

afterEach(() => {
  cleanup();
  document.head.querySelector("style[data-settings-css]")?.remove();
});

it("shows two M4 capability forms without an API or local switch", async () => {
  renderScreen();
  expect(await screen.findAllByText("未设置")).toHaveLength(4);
  expect(screen.getByRole("form", { name: "页面识别" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "翻译" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "术语抽取" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "问答" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "问答" }).getAttribute("id")).toBe(
    "settings-ai-qa",
  );
  expect(screen.getAllByRole("button", { name: "保存" })).toHaveLength(4);
  expect(screen.queryByRole("button", { name: "API" })).toBeNull();
  expect(screen.queryByRole("button", { name: "本地" })).toBeNull();
  expect(document.body.textContent).not.toContain("API / 本地");
  expect(screen.queryByRole("button", { name: "术语" })).toBeNull();
  const nav = screen.getByRole("navigation", { name: "设置" });
  expect(
    [...nav.querySelectorAll("button")].map((node) => node.textContent),
  ).toEqual(["AI 服务", "隐私与数据", "关于"]);
});

it("lets the settings main pane scroll in a 795px viewport", async () => {
  applySettingsCss();
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 1280,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 795,
  });
  renderScreen();
  expect(await screen.findAllByRole("button", { name: "保存" })).toHaveLength(
    4,
  );
  const shell = settingsNode(".oi-settings");
  const side = settingsNode(".oi-settings-side");
  const main = settingsNode(".oi-settings-main");
  shell.style.height = "795px";
  expect(getComputedStyle(shell).overflow).toBe("hidden");
  expect(getComputedStyle(side).flexShrink).toBe("0");
  expect(getComputedStyle(main).overflowY).toBe("auto");
  expect(["0", "0px"]).toContain(getComputedStyle(main).minHeight);
  fireEvent.click(screen.getByRole("button", { name: "隐私与数据" }));
  expect(screen.getByRole("heading", { name: "隐私与数据" })).toBeTruthy();
  expect(getComputedStyle(settingsNode(".oi-settings-main")).overflowY).toBe(
    "auto",
  );
  fireEvent.click(screen.getByRole("button", { name: "AI 服务" }));
  const second = saveButtons()[1];
  if (second === undefined) {
    throw new Error("save");
  }
  main.scrollTop = main.scrollHeight;
  expect(second.isConnected).toBe(true);
});

it("saves multimodal fields, clears the key, and refreshes status", async () => {
  let multimodal: "configured" | "unconfigured" = "unconfigured";
  const save = vi.fn((draft: AiServiceDraft) => {
    expect(draft).toEqual({
      capability: "multimodal",
      vendorId: "acme",
      format: "openai-chat",
      baseUrl: "https://example.test",
      modelId: "vision",
      allowedHosts: ["example.test"],
      secret: SECRET,
    });
    multimodal = "configured";
    return Promise.resolve({
      ok: true as const,
      value: {
        capability: "multimodal" as const,
        vendorId: "acme",
        format: "openai-chat" as const,
        baseUrl: "https://example.test",
        modelId: "vision",
        allowedHosts: ["example.test"],
      },
    });
  });
  renderScreen({
    readStatus: () =>
      Promise.resolve({
        ok: true as const,
        value: { multimodal, translation: "unconfigured" as const },
      }),
    save,
  });
  await screen.findAllByText("未设置");
  fill("页面识别");
  fireEvent.click(saveButtons()[0] ?? missingSave());
  expect(await screen.findByText("已设置")).toBeTruthy();
  expect(secretInputs()[0]?.value).toBe("");
  expect(document.body.textContent).not.toContain(SECRET);
  expect(save).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
});

it("keeps the key and shows an inline alert when save fails", async () => {
  renderScreen({
    save: () =>
      Promise.resolve({
        ok: false as const,
        error: { code: "save_failed" },
      }),
  });
  await screen.findAllByText("未设置");
  fill("翻译");
  fireEvent.click(saveButtons()[1] ?? missingSave());
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("没有保存。");
  expect(alert.textContent).not.toContain(SECRET);
  expect(secretInputs()[1]?.value).toBe(SECRET);
  expect(screen.queryByText("已设置")).toBeNull();
});

it("saves the term-extraction capability on its own form", async () => {
  let termExtraction: "configured" | "unconfigured" = "unconfigured";
  const save = vi.fn((draft: AiServiceDraft) => {
    expect(draft.capability).toBe("term-extraction");
    expect(draft.vendorId).toBe("acme");
    expect(draft.secret).toBe(SECRET);
    termExtraction = "configured";
    return Promise.resolve({
      ok: true as const,
      value: {
        capability: "term-extraction" as const,
        vendorId: "acme",
        format: "openai-chat" as const,
        baseUrl: "https://example.test",
        modelId: "vision",
        allowedHosts: ["example.test"],
      },
    });
  });
  renderScreen({
    save,
    readStatus: () =>
      Promise.resolve({
        ok: true as const,
        value: {
          multimodal: "unconfigured" as const,
          translation: "unconfigured" as const,
          termExtraction,
          qa: "unconfigured" as const,
        },
      }),
  });
  const form = await screen.findByRole("form", { name: "术语抽取" });
  expect(form.textContent).toContain("未设置");
  fill("术语抽取");
  fireEvent.click(saveButtons()[2] ?? missingSave());
  await vi.waitFor(() => {
    expect(save).toHaveBeenCalledTimes(1);
    expect(secretInputs()[2]?.value).toBe("");
    expect(form.textContent).toContain("已设置");
  });
});

it("shows a save failure instead of a read failure for other save errors", async () => {
  renderScreen({
    save: () =>
      Promise.resolve({
        ok: false as const,
        error: { code: "invalid_payload" },
      }),
  });
  await screen.findAllByText("未设置");
  fill("页面识别");
  fireEvent.click(saveButtons()[0] ?? missingSave());
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("没有保存。");
  expect(alert.textContent).not.toBe("状态没有读到。");
  expect(secretInputs()[0]?.value).toBe(SECRET);
});

function renderScreen(over: Partial<AiSettingsClient> = {}): void {
  render(
    <SettingsScreen
      ai={aiClient(over)}
      egress={idleEgress()}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
}

function fill(formName: string): void {
  const form = screen.getByRole("form", { name: formName });
  fireEvent.change(field(form, "服务商"), { target: { value: "acme" } });
  fireEvent.change(field(form, "接口格式"), {
    target: { value: "openai-chat" },
  });
  fireEvent.change(field(form, "基础地址"), {
    target: { value: "https://example.test" },
  });
  fireEvent.change(field(form, "模型"), {
    target: { value: formName === "翻译" ? "chat" : "vision" },
  });
  fireEvent.change(field(form, "允许的主机"), {
    target: { value: "example.test" },
  });
  fireEvent.change(field(form, "密钥"), { target: { value: SECRET } });
}

function applySettingsCss(): void {
  const style = document.createElement("style");
  style.dataset.settingsCss = "";
  style.textContent = readFileSync(
    path.resolve("apps/desktop/src/renderer/settings.css"),
    "utf8",
  );
  document.head.append(style);
}

function settingsNode(selector: string): HTMLElement {
  const node = document.querySelector(selector);
  if (!(node instanceof HTMLElement)) {
    throw new Error(selector);
  }
  return node;
}

function field(form: HTMLElement, label: string): HTMLElement {
  const node = [...form.querySelectorAll("label")].find((item) =>
    item.textContent.startsWith(label),
  );
  const control = node?.querySelector("input, textarea, select");
  if (!(control instanceof HTMLElement)) {
    throw new Error(label);
  }
  return control;
}

function saveButtons(): HTMLElement[] {
  return screen.getAllByRole("button", { name: "保存" });
}

function secretInputs(): HTMLInputElement[] {
  return screen.getAllByLabelText("密钥").filter(isPassword);
}

function isPassword(node: HTMLElement): node is HTMLInputElement {
  return node instanceof HTMLInputElement;
}

function missingSave(): HTMLElement {
  throw new Error("save");
}

function aiClient(over: Partial<AiSettingsClient>): AiSettingsClient {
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
    ...over,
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
