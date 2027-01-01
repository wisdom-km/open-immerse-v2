// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TermsSidebar } from "../../src/ui/terms-sidebar.js";
import { DOC, fakeClient, sampleTerm } from "./fake-terms-client.js";

afterEach(() => {
  cleanup();
});

function renderReady(
  client: ReturnType<typeof fakeClient>,
  onJumpToPage: (page: number) => void = () => undefined,
) {
  return render(
    <TermsSidebar
      client={client}
      documentId={DOC}
      onJumpToPage={onJumpToPage}
      onOpenAiSettings={() => undefined}
      onClose={() => undefined}
    />,
  );
}

it("filters, scopes, and sorts the plain-text term rows", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({
          termId: "t1",
          surface: "<script>x</script>",
          translation: null,
          occurrences: 1,
          firstOccurrence: { page: 4, blockId: "b", sourceBlockId: "s" },
        }),
        sampleTerm({
          termId: "t2",
          surface: "BLEU",
          translation: null,
          keepOriginal: true,
          inGlossary: true,
          occurrences: 9,
          firstOccurrence: { page: 1, blockId: "b", sourceBlockId: "s" },
        }),
      ],
    },
  });
  renderReady(client);
  expect(await screen.findByText("<script>x</script>")).toBeTruthy();
  expect(document.querySelector("script")).toBeNull();
  expect(screen.getByText(/（未译）/)).toBeTruthy();
  expect(screen.getByText(/（不译）/)).toBeTruthy();
  expect(screen.getByText(/已在术语表/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("筛选术语"), {
    target: { value: "BLEU" },
  });
  expect(screen.queryByText("<script>x</script>")).toBeNull();
  fireEvent.change(screen.getByLabelText("筛选术语"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByRole("button", { name: "已入表" }));
  expect(screen.queryByText("<script>x</script>")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "全部" }));
  fireEvent.change(screen.getByLabelText("排序"), {
    target: { value: "alpha" },
  });
  const labels = [...document.querySelectorAll("li button")].map(
    (node) => node.textContent,
  );
  expect(labels[0]).toContain("<script>x</script>");
});

it("opens detail, jumps, adds, and reports glossary conflicts", async () => {
  const jump = vi.fn();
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
    addResult: { kind: "conflict", existingTarget: "查询" },
  });
  renderReady(client, jump);
  fireEvent.click(await screen.findByRole("button", { name: /query/ }));
  fireEvent.click(screen.getByRole("button", { name: "跳到首次出现" }));
  expect(jump).toHaveBeenCalledWith(2);
  fireEvent.click(screen.getByRole("button", { name: "加入术语表" }));
  fireEvent.change(screen.getByLabelText("译名"), {
    target: { value: "询问" },
  });
  fireEvent.click(screen.getByRole("button", { name: "加入术语表" }));
  expect(await screen.findByText("术语表里已有译名：查询")).toBeTruthy();
  expect(screen.getByRole("button", { name: "修改译名" })).toBeTruthy();
  expect(client.addGlossaryEntry).toHaveBeenCalledWith({
    source: "query",
    target: "询问",
  });
  fireEvent.click(screen.getByRole("button", { name: "全部术语" }));
  expect(screen.getByLabelText("筛选术语")).toBeTruthy();
});

it("rejects a blank translation and keeps the draft", async () => {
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
  });
  renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /key/ }));
  const input = await screen.findByLabelText("译名");
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "保存" }));
  expect(await screen.findByText("译名不能为空")).toBeTruthy();
  expect(screen.getByLabelText("译名")).toHaveProperty("value", "   ");
  expect(client.updateGlossaryEntry).not.toHaveBeenCalled();
});

it("confirms delete with cancel focused and then asks to retranslate", async () => {
  const client = fakeClient({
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
  });
  renderReady(client);
  fireEvent.click(await screen.findByRole("button", { name: /value/ }));
  fireEvent.click(screen.getByRole("button", { name: "从术语库删除…" }));
  const dialog = await screen.findByRole("dialog");
  expect(dialog.textContent).toContain("之后的翻译不再统一这个译名");
  expect(dialog.textContent).toContain("已有译文不变");
  expect(document.activeElement?.textContent).toBe("取消");
  fireEvent.click(screen.getByRole("button", { name: "删除" }));
  expect(await screen.findByText("重译本文以统一译名")).toBeTruthy();
});

it("does not render deferred term features", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [sampleTerm({ termId: "t1", surface: "head" })],
    },
  });
  renderReady(client);
  await screen.findByText("head");
  const text = document.body.textContent;
  expect(text).not.toContain("AI 解释");
  expect(text).not.toContain("下一处");
  expect(text).not.toContain("Ctrl+Shift+T");
  expect(text).not.toContain("⌘\\");
  expect(screen.queryByRole("button", { name: "新增术语" })).toBeNull();
});

it("moves with arrows and ignores keys while typing or composing", async () => {
  const client = fakeClient({
    state: {
      status: "ready",
      extractorVersion: "1",
      terms: [
        sampleTerm({ termId: "t1", surface: "alpha", occurrences: 2 }),
        sampleTerm({ termId: "t2", surface: "beta", occurrences: 1 }),
      ],
    },
  });
  renderReady(client);
  await screen.findByText("alpha");
  const sidebar = screen.getByRole("complementary", { name: "术语" });
  fireEvent.keyDown(sidebar, { key: "ArrowDown" });
  const list = screen.getByRole("list", { name: "术语列表" });
  list.focus();
  fireEvent.keyDown(list, { key: "Enter" });
  expect(
    await screen.findByRole("button", { name: "跳到首次出现" }),
  ).toBeTruthy();
  fireEvent.keyDown(sidebar, { key: "Escape" });
  expect(screen.getByLabelText("筛选术语")).toBeTruthy();
  const filter = screen.getByLabelText("筛选术语");
  fireEvent.keyDown(filter, { key: "ArrowDown" });
  expect(screen.getByLabelText("筛选术语")).toBeTruthy();
  fireEvent.keyDown(sidebar, { key: "Enter", isComposing: true });
  expect(screen.queryByRole("button", { name: "跳到首次出现" })).toBeNull();
});
