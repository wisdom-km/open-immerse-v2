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
  DiagnosticsClient,
  SettingsClient,
  SettingsDraft,
  SettingsStatus,
} from "../../src/ui/settings-client.js";
import { SettingsScreen } from "../../src/ui/settings-screen.js";

const SECRET = "oitest_parse_service_key";
const MARKETING = "填一个 API Key 就能开始翻译和评估";

afterEach(() => {
  cleanup();
});

it("shows four AI capability forms without an API or local switch", async () => {
  render(
    <SettingsScreen
      client={client()}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  expect(await screen.findAllByText("未设置")).toHaveLength(4);
  expect(screen.getByRole("form", { name: "页面识别" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "翻译" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "术语抽取" })).toBeTruthy();
  const qa = screen.getByRole("form", { name: "问答" });
  expect(qa.getAttribute("id")).toBe("settings-ai-qa");
  expect(qa.getAttribute("data-capability")).toBe("qa");
  const nav = screen.getByRole("navigation", { name: "设置" });
  expect(nav.querySelectorAll("button").length).toBe(2);
  expect(nav.textContent).toBe("AI 服务关于");
  expect(screen.queryByRole("button", { name: "通用" })).toBeNull();
  expect(screen.getAllByRole("button", { name: "保存" })).toHaveLength(4);
  expect(document.querySelectorAll(".oi-settings-save").length).toBe(4);
  expect(screen.queryByRole("button", { name: "测试连接" })).toBeNull();
  expect(document.body.textContent).not.toContain(MARKETING);
  expect(document.body.textContent).not.toContain("测试连接");
});

it("saves the translation form and keeps qa unconfigured", async () => {
  let status: SettingsStatus = {
    multimodal: "unconfigured",
    translation: "unconfigured",
    termExtraction: "unconfigured",
    qa: "unconfigured",
  };
  const save = vi.fn((draft: SettingsDraft) => {
    expect(draft.capability).toBe("translation");
    status = { ...status, translation: "configured" };
    return Promise.resolve({
      ok: true as const,
      value: { state: "configured" as const },
    });
  });
  render(
    <SettingsScreen
      client={client({
        save,
        readStatus: () => Promise.resolve({ ok: true, value: status }),
      })}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  await screen.findAllByText("未设置");
  fill("翻译");
  fireEvent.click(saveButton("翻译"));
  await screen.findByText("已设置");
  expect(secretInput("翻译").value).toBe("");
  expect(screen.getByRole("form", { name: "翻译" }).textContent).toContain(
    "已设置",
  );
  expect(screen.getByRole("form", { name: "问答" }).textContent).toContain(
    "未设置",
  );
  expect(save).toHaveBeenCalledTimes(1);
});

it("saves the qa form without changing translation status", async () => {
  let status: SettingsStatus = {
    multimodal: "unconfigured",
    translation: "configured",
    termExtraction: "unconfigured",
    qa: "unconfigured",
  };
  const save = vi.fn((draft: SettingsDraft) => {
    expect(draft.capability).toBe("qa");
    expect(JSON.stringify({ ...draft, secret: "" })).not.toContain(SECRET);
    status = { ...status, qa: "configured" };
    return Promise.resolve({
      ok: true as const,
      value: { state: "configured" as const },
    });
  });
  render(
    <SettingsScreen
      client={client({
        save,
        readStatus: () => Promise.resolve({ ok: true, value: status }),
      })}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  const form = await screen.findByRole("form", { name: "问答" });
  expect(form.textContent).toContain("未设置");
  fill("问答");
  fireEvent.click(saveButton("问答"));
  await waitFor(() => {
    expect(form.textContent).toContain("已设置");
  });
  expect(secretInput("问答").value).toBe("");
  expect(screen.getByRole("form", { name: "翻译" }).textContent).toContain(
    "已设置",
  );
  expect(document.body.textContent).not.toContain(SECRET);
  expect(save).toHaveBeenCalledTimes(1);
  expect(form.querySelector("[role='status']")).toBeTruthy();
});

it("keeps the qa key in the field and out of the error when save fails", async () => {
  const save = vi.fn(() =>
    Promise.resolve({
      ok: false as const,
      error: { code: "save_failed" },
    }),
  );
  render(
    <SettingsScreen
      client={client({ save })}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  await screen.findAllByText("未设置");
  fill("问答");
  fireEvent.click(saveButton("问答"));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("没有保存。");
  expect(alert.textContent).not.toContain(SECRET);
  expect(secretInput("问答").value).toBe(SECRET);
  expect(screen.getByRole("form", { name: "问答" }).textContent).not.toContain(
    "已设置",
  );
});

it("does not send a blank qa key", async () => {
  const save = vi.fn();
  render(
    <SettingsScreen
      client={client({ save })}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  await screen.findAllByText("未设置");
  fireEvent.click(saveButton("问答"));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "还有空着的项。",
  );
  expect(save).not.toHaveBeenCalled();
});

it("lets the keyboard reach the qa save button", async () => {
  render(
    <SettingsScreen
      client={client()}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  await screen.findAllByText("未设置");
  const save = saveButton("问答");
  save.focus();
  expect(document.activeElement).toBe(save);
  expect(save.getAttribute("type")).toBe("submit");
});

it("returns from the button and from Escape", async () => {
  const onClose = vi.fn();
  render(
    <SettingsScreen
      client={client()}
      diagnostics={idleDiagnostics()}
      onClose={onClose}
    />,
  );
  await screen.findAllByText("未设置");
  fireEvent.click(screen.getByRole("button", { name: "返回" }));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(2);
});

it("shows the storage and key errors inline", async () => {
  const { rerender } = render(
    <SettingsScreen
      client={client({
        readStatus: () =>
          Promise.resolve({
            ok: false,
            error: { code: "storage_corrupt" },
          }),
      })}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "存储数据无法读取。",
  );
  rerender(
    <SettingsScreen
      client={client({
        readStatus: () =>
          Promise.resolve({
            ok: false,
            error: { code: "secret_unavailable" },
          }),
      })}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "本机密钥不可用。",
  );
});

function fill(formName: string): void {
  const form = screen.getByRole("form", { name: formName });
  fireEvent.change(field(form, "服务商"), { target: { value: "vendor" } });
  fireEvent.change(field(form, "接口格式"), {
    target: { value: "openai-chat" },
  });
  fireEvent.change(field(form, "基础地址"), {
    target: { value: "https://example.test" },
  });
  fireEvent.change(field(form, "模型"), { target: { value: "model" } });
  fireEvent.change(field(form, "允许的主机"), {
    target: { value: "example.test" },
  });
  fireEvent.change(secretInput(formName), { target: { value: SECRET } });
}

function saveButton(formName: string): HTMLButtonElement {
  const form = screen.getByRole("form", { name: formName });
  const node = form.querySelector("button.oi-settings-save");
  if (!(node instanceof HTMLButtonElement)) {
    throw new Error("save");
  }
  return node;
}

function secretInput(formName: string): HTMLInputElement {
  const form = screen.getByRole("form", { name: formName });
  const node = field(form, "密钥");
  if (!(node instanceof HTMLInputElement)) {
    throw new Error("secret");
  }
  return node;
}

function field(form: HTMLElement, label: string): HTMLElement {
  const labels = [...form.querySelectorAll("label")];
  const match = labels.find((item) => item.textContent?.includes(label));
  const control = match?.querySelector("input, select, textarea");
  if (!(control instanceof HTMLElement)) {
    throw new Error(label);
  }
  return control;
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

function client(over: Partial<SettingsClient> = {}): SettingsClient {
  return {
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
    save: () => Promise.resolve({ ok: true, value: { state: "configured" } }),
    ...over,
  };
}
