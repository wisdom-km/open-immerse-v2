// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import type { DiagnosticsClient } from "@oi/feature-settings/ui";

import { SettingsScreen } from "../src/renderer/settings-screen.js";
import type {
  AiSettingsClient,
  EgressSettingsClient,
} from "../src/renderer/settings-client.js";

afterEach(() => {
  cleanup();
});

it("scrolls and focuses the qa form when asked to open 问答设置", async () => {
  render(
    <SettingsScreen
      ai={idleAi()}
      egress={idleEgress()}
      diagnostics={idleDiagnostics()}
      focusQa
      onClose={() => undefined}
    />,
  );
  const form = await screen.findByRole("form", { name: "问答" });
  expect(form.getAttribute("id")).toBe("settings-ai-qa");
  const field = form.querySelector("input, textarea, select, button");
  expect(field).toBeInstanceOf(HTMLElement);
  await waitFor(() => {
    expect(document.activeElement).toBe(field);
  });
});

it("saves the qa capability on its own form", async () => {
  let qa: "configured" | "unconfigured" = "unconfigured";
  const save = (draft: { capability: string }) => {
    expect(draft.capability).toBe("qa");
    qa = "configured";
    return Promise.resolve({
      ok: true as const,
      value: {
        capability: "qa" as const,
        vendorId: "acme",
        format: "openai-chat" as const,
        baseUrl: "https://example.test",
        modelId: "chat",
        allowedHosts: ["example.test"],
      },
    });
  };
  render(
    <SettingsScreen
      ai={{
        readStatus: () =>
          Promise.resolve({
            ok: true as const,
            value: {
              multimodal: "unconfigured" as const,
              translation: "unconfigured" as const,
              termExtraction: "unconfigured" as const,
              qa,
            },
          }),
        save,
      }}
      egress={idleEgress()}
      diagnostics={idleDiagnostics()}
      onClose={() => undefined}
    />,
  );
  const form = await screen.findByRole("form", { name: "问答" });
  fireEvent.change(field(form, "服务商"), { target: { value: "acme" } });
  fireEvent.change(field(form, "接口格式"), {
    target: { value: "openai-chat" },
  });
  fireEvent.change(field(form, "基础地址"), {
    target: { value: "https://example.test" },
  });
  fireEvent.change(field(form, "模型"), { target: { value: "chat" } });
  fireEvent.change(field(form, "允许的主机"), {
    target: { value: "example.test" },
  });
  fireEvent.change(field(form, "密钥"), { target: { value: "secret" } });
  fireEvent.click(form.querySelector("button.oi-settings-save") as HTMLElement);
  await waitFor(() => {
    expect(form.textContent).toContain("已设置");
  });
});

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

function idleAi(): AiSettingsClient {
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
    save: () => Promise.resolve({ ok: false, error: { code: "save_failed" } }),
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
