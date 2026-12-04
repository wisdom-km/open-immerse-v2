// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type {
  SettingsClient,
  SettingsDraft,
} from "../../src/ui/settings-client.js";
import { SettingsScreen } from "../../src/ui/settings-screen.js";

const SECRET = "oitest_parse_service_key";
const MARKETING = "填一个 API Key 就能开始翻译和评估";

afterEach(() => {
  cleanup();
});

it("shows only AI 服务 and a single save button", async () => {
  render(<SettingsScreen client={client()} onClose={() => undefined} />);
  expect(await screen.findByText("未设置")).toBeTruthy();
  const nav = screen.getByRole("navigation", { name: "设置" });
  expect(nav.querySelectorAll("button").length).toBe(1);
  expect(nav.textContent).toBe("AI 服务");
  expect(screen.getByRole("button", { name: "保存" })).toBeTruthy();
  expect(document.querySelectorAll(".oi-settings-save").length).toBe(1);
  expect(document.querySelectorAll(".oi-settings-row").length).toBe(6);
  expect(screen.queryByRole("button", { name: "测试连接" })).toBeNull();
  expect(document.body.textContent).not.toContain(MARKETING);
  expect(document.body.textContent).not.toContain("测试连接");
});

it("clears only the key and shows 已设置 after a save", async () => {
  const save = vi.fn((draft: SettingsDraft) => {
    expect(JSON.stringify({ ...draft, secret: "" })).not.toContain(SECRET);
    return Promise.resolve({
      ok: true as const,
      value: { state: "configured" as const },
    });
  });
  render(
    <SettingsScreen client={client({ save })} onClose={() => undefined} />,
  );
  await screen.findByText("未设置");
  fill();
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  expect(await screen.findByText("已设置")).toBeTruthy();
  expect(secretInput().value).toBe("");
  expect(screen.getByLabelText("基础地址")).toHaveProperty(
    "value",
    "https://example.test",
  );
  expect(document.body.textContent).not.toContain(SECRET);
  expect(save).toHaveBeenCalledTimes(1);
});

it("keeps the key in the field and out of the error when save fails", async () => {
  const save = vi.fn(() =>
    Promise.resolve({
      ok: false as const,
      error: { code: "save_failed" },
    }),
  );
  render(
    <SettingsScreen client={client({ save })} onClose={() => undefined} />,
  );
  await screen.findByText("未设置");
  fill();
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toBe("没有保存。");
  expect(alert.textContent).not.toContain(SECRET);
  expect(secretInput().value).toBe(SECRET);
  expect(screen.queryByText("已设置")).toBeNull();
});

it("does not send a blank key", async () => {
  const save = vi.fn();
  render(
    <SettingsScreen client={client({ save })} onClose={() => undefined} />,
  );
  await screen.findByText("未设置");
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "还有空着的项。",
  );
  expect(save).not.toHaveBeenCalled();
});

it("returns from the button and from Escape", async () => {
  const onClose = vi.fn();
  render(<SettingsScreen client={client()} onClose={onClose} />);
  await screen.findByText("未设置");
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
      onClose={() => undefined}
    />,
  );
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "本机密钥不可用。",
  );
});

function fill(): void {
  fireEvent.change(screen.getByLabelText("服务商"), {
    target: { value: "vendor" },
  });
  fireEvent.change(screen.getByLabelText("接口格式"), {
    target: { value: "openai" },
  });
  fireEvent.change(screen.getByLabelText("基础地址"), {
    target: { value: "https://example.test" },
  });
  fireEvent.change(screen.getByLabelText("模型"), {
    target: { value: "model" },
  });
  fireEvent.change(screen.getByLabelText("允许的主机"), {
    target: { value: "example.test" },
  });
  fireEvent.change(secretInput(), { target: { value: SECRET } });
}

function secretInput(): HTMLInputElement {
  const node = screen.getByLabelText("密钥");
  if (!(node instanceof HTMLInputElement)) {
    throw new Error("secret");
  }
  return node;
}

function client(over: Partial<SettingsClient> = {}): SettingsClient {
  return {
    readStatus: () =>
      Promise.resolve({ ok: true, value: { state: "unconfigured" } }),
    save: () => Promise.resolve({ ok: true, value: { state: "configured" } }),
    ...over,
  };
}
