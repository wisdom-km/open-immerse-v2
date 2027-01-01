// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { TermsSidebar } from "../../src/ui/terms-sidebar.js";
import {
  DOC,
  fakeClient,
  sampleQuote,
  sampleTerm,
} from "./fake-terms-client.js";

afterEach(() => {
  cleanup();
});

function renderReady(
  client: ReturnType<typeof fakeClient>,
  documentId: string = DOC,
) {
  return render(
    <TermsSidebar
      client={client}
      documentId={documentId}
      onJumpToPage={() => undefined}
      onOpenAiSettings={() => undefined}
      onClose={() => undefined}
    />,
  );
}

it("matches glossary notes without regard to case", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "Attention",
          translation: "注意力",
          inGlossary: true,
        }),
      ],
    },
    glossary: [{ source: "attention", target: "注意力", note: "机制" }],
  });
  renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /Attention/ }));
  expect(await screen.findByLabelText("译名")).toHaveProperty(
    "value",
    "注意力",
  );
  expect(screen.getByLabelText("备注")).toHaveProperty("value", "机制");
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  await waitFor(() => {
    expect(client.updateGlossaryEntry).toHaveBeenCalledWith({
      source: "attention",
      target: "注意力",
      note: "机制",
    });
  });
});

it("keeps a non-empty translation when update fails", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "key",
          translation: "键",
          inGlossary: true,
        }),
      ],
    },
    glossary: [{ source: "key", target: "键", note: "n" }],
    failUpdate: true,
  });
  renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /key/ }));
  fireEvent.change(await screen.findByLabelText("译名"), {
    target: { value: "钥匙" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  expect(await screen.findByText("没有保存译名")).toBeTruthy();
  expect(screen.queryByText("译名不能为空")).toBeNull();
  expect(screen.getByLabelText("译名")).toHaveProperty("value", "钥匙");
});

it("shows add, delete, and listGlossary failures", async () => {
  const addClient = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "query",
          translation: "查询",
        }),
      ],
    },
    failAdd: true,
  });
  const first = renderReady(addClient);
  fireEvent.click(await screen.findByRole("button", { name: /query/ }));
  fireEvent.click(screen.getByRole("button", { name: "加入术语表" }));
  expect(await screen.findByText("没有加入术语表")).toBeTruthy();
  first.unmount();

  const deleteClient = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "value",
          translation: "值",
          inGlossary: true,
        }),
      ],
    },
    glossary: [{ source: "value", target: "值" }],
    failDelete: true,
  });
  const second = renderReady(deleteClient);
  fireEvent.click(await screen.findByRole("button", { name: /value/ }));
  fireEvent.click(screen.getByRole("button", { name: "从术语库删除…" }));
  fireEvent.click(await screen.findByRole("button", { name: "删除" }));
  expect(await screen.findByText("没有从术语库删除")).toBeTruthy();
  expect(screen.getByRole("dialog")).toBeTruthy();
  second.unmount();

  const listClient = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [sampleTerm({ termId: "t1", surface: "head" })],
    },
    failList: true,
  });
  renderReady(listClient);
  expect(await screen.findByText("术语表没有读出来")).toBeTruthy();
  expect(screen.getByText("head")).toBeTruthy();
});

it("shows a readable error when glossary calls throw", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "query",
          translation: "查询",
        }),
      ],
    },
    throwAdd: true,
  });
  renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /query/ }));
  fireEvent.click(screen.getByRole("button", { name: "加入术语表" }));
  expect(await screen.findByText("没有加入术语表")).toBeTruthy();
});

it("opens detail with Enter only from the term list", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [sampleTerm({ termId: "t1", surface: "alpha" })],
    },
  });
  renderReady(client);
  await screen.findByText("alpha");
  const sidebar = screen.getByRole("complementary", { name: "术语" });
  fireEvent.keyDown(sidebar, { key: "ArrowDown" });
  const close = screen.getByRole("button", { name: "关闭" });
  close.focus();
  fireEvent.keyDown(close, { key: "Enter" });
  expect(screen.queryByRole("button", { name: "跳到首次出现" })).toBeNull();
  const list = screen.getByRole("list", { name: "术语列表" });
  list.focus();
  fireEvent.keyDown(list, { key: "Enter" });
  expect(
    await screen.findByRole("button", { name: "跳到首次出现" }),
  ).toBeTruthy();
});

it("styles once-consent as primary and offers conflict edit", async () => {
  const consent = fakeClient({
    state: {
      status: "needs_consent",
      quote: sampleQuote(),
      terms: [],
    },
  });
  const first = renderReady(consent);
  const once = await screen.findByRole("button", { name: "本次同意" });
  expect(once.getAttribute("data-primary")).toBe("true");
  expect(once.className).toContain("oi-terms-primary");
  expect(document.activeElement?.textContent).toBe("取消");
  first.unmount();

  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "query",
          translation: null,
        }),
      ],
    },
    glossary: [{ source: "query", target: "查询", note: "旧备注" }],
    addResult: { kind: "conflict", existingTarget: "查询" },
  });
  renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /query/ }));
  fireEvent.click(screen.getByRole("button", { name: "加入术语表" }));
  fireEvent.change(screen.getByLabelText("译名"), {
    target: { value: "询问" },
  });
  fireEvent.click(screen.getByRole("button", { name: "加入术语表" }));
  expect(await screen.findByText("术语表里已有译名：查询")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "修改译名" }));
  expect(await screen.findByLabelText("译名")).toHaveProperty("value", "查询");
  expect(screen.getByLabelText("备注")).toHaveProperty("value", "旧备注");
  fireEvent.change(screen.getByLabelText("译名"), {
    target: { value: "询问" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  await waitFor(() => {
    expect(client.updateGlossaryEntry).toHaveBeenCalled();
  });
  expect(client.addGlossaryEntry).toHaveBeenCalledTimes(1);
});

it("clears the previous document immediately and restores focus", async () => {
  let release: (() => void) | undefined;
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [sampleTerm({ termId: "t1", surface: "alpha" })],
    },
    getForDocument: (documentId) => {
      if (documentId === "doc-2") {
        return new Promise((resolve) => {
          release = () => {
            resolve({
              ok: true,
              value: {
                status: "ready",
                extractorVersion: "1",
                terms: [sampleTerm({ termId: "t2", surface: "beta" })],
              },
            });
          };
        });
      }
      return Promise.resolve({
        ok: true,
        value: {
          status: "ready",
          extractorVersion: "1",
          terms: [sampleTerm({ termId: "t1", surface: "alpha" })],
        },
      });
    },
  });
  const view = renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /alpha/ }));
  expect(
    await screen.findByRole("button", { name: "跳到首次出现" }),
  ).toBeTruthy();
  expect(document.activeElement?.textContent).toBe("全部术语");
  view.rerender(
    <TermsSidebar
      client={client}
      documentId="doc-2"
      onJumpToPage={() => undefined}
      onOpenAiSettings={() => undefined}
      onClose={() => undefined}
    />,
  );
  expect(screen.queryByText("alpha")).toBeNull();
  expect(screen.queryByRole("button", { name: "跳到首次出现" })).toBeNull();
  release?.();
  expect(await screen.findByText("beta")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /beta/ }));
  fireEvent.click(screen.getByRole("button", { name: "全部术语" }));
  await waitFor(() => {
    expect(document.activeElement?.getAttribute("data-term-id")).toBe("t2");
  });
});
