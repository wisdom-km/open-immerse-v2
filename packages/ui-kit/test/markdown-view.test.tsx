// @vitest-environment happy-dom
import { parseAssetId } from "@oi/contracts";
import type { MdBlock, MdDocument, MdInline, SourceSpan } from "@oi/contracts";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { MarkdownView } from "../src/markdown/markdown-view.js";

afterEach(() => {
  cleanup();
});

it("renders inline and block math from one document", () => {
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "paragraph",
          inline: [text("前"), math("a+b"), text("后")],
          src: span,
        },
        { t: "math", tex: "c", src: span },
      ])}
    />,
  );
  expect(container.querySelectorAll(".katex")).toHaveLength(2);
  expect(
    container.querySelector("[data-display='inline'] .katex"),
  ).not.toBeNull();
  expect(
    container.querySelector("[data-display='block'] .katex"),
  ).not.toBeNull();
  expect(container.textContent).toContain("前");
  expect(container.textContent).toContain("后");
  expect(container.querySelectorAll("a")).toHaveLength(0);
});

it("keeps the rest of a paragraph when one formula fails", () => {
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "paragraph",
          inline: [
            text("前"),
            { t: "math", tex: "\\bad", src: span, blocked: "too_long" },
            text("后"),
          ],
          src: span,
        },
      ])}
    />,
  );
  expect(container.textContent).toContain("前");
  expect(container.textContent).toContain("\\bad");
  expect(container.textContent).toContain("后");
  const errors = container.querySelectorAll("[data-math-error]");
  expect(errors).toHaveLength(1);
  expect(errors[0]?.textContent).toBe("\\bad");
  expect(container.querySelectorAll("[data-math]")).toHaveLength(0);
});

it("shows blocked HTML as text", () => {
  const raw = "<script>alert(1)</script>";
  const { container } = render(
    <MarkdownView
      value={doc([
        { t: "html_blocked", raw, src: span },
        {
          t: "paragraph",
          inline: [{ t: "html_blocked", raw, src: span }],
          src: span,
        },
      ])}
    />,
  );
  expect(container.querySelector("script")).toBeNull();
  expect(container.textContent).toContain("已屏蔽 HTML");
  expect(container.textContent).toContain(raw);
});

it("does not turn image destinations into URLs", () => {
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "image",
          image: {
            alt: "图",
            destination: "file:///tmp/a.png",
            assetId: null,
          },
          src: span,
        },
        {
          t: "paragraph",
          inline: [
            {
              t: "image",
              image: {
                alt: "远程",
                destination: "https://example.com/a.png",
                assetId: null,
              },
              src: span,
            },
          ],
          src: span,
        },
      ])}
    />,
  );
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toContain("图");
  expect(container.textContent).toContain("远程");
  expect(container.innerHTML.includes("file://")).toBe(false);
  expect(container.innerHTML.includes("https://")).toBe(false);
  expect(container.innerHTML.includes("example.com")).toBe(false);
});

it("loads a formula crop only from its asset id", () => {
  const parsed = parseAssetId("crop-1");
  if (!parsed.ok) {
    throw new Error("asset id");
  }
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "formula_crop",
          crop: {
            type: "formula_crop",
            display: "inline",
            assetId: parsed.value,
            fragmentId: "f",
          },
          src: span,
        },
        {
          t: "formula_crop",
          crop: {
            type: "formula_crop",
            display: "block",
            kind: "page_link",
            page: 3,
            fragmentId: "g",
          },
          src: span,
        },
      ])}
    />,
  );
  const image = container.querySelector("img");
  expect(image?.getAttribute("src")).toBe("oi-asset://asset/crop-1");
  expect(container.querySelector("[data-page-link]")?.textContent).toBe("3");
  expect(container.innerHTML.includes("file://")).toBe(false);
});

it("hands an existing destination to the host and does not navigate", () => {
  const onLink = vi.fn();
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "paragraph",
          inline: [
            {
              t: "link",
              destination: "https://example.com/paper",
              c: [text("这里")],
              src: span,
            },
          ],
          src: span,
        },
      ])}
      onLink={onLink}
    />,
  );
  expect(container.querySelector("a")).toBeNull();
  fireEvent.click(container.querySelector("[data-md-link]") as Element);
  expect(onLink).toHaveBeenCalledTimes(1);
  expect(onLink).toHaveBeenCalledWith("https://example.com/paper");
});

it("shows a link as text when the host did not pass onLink", () => {
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "paragraph",
          inline: [
            {
              t: "link",
              destination: "mailto:a@b.c",
              c: [text("信")],
              src: span,
            },
          ],
          src: span,
        },
      ])}
    />,
  );
  expect(container.querySelector("a")).toBeNull();
  expect(container.textContent).toContain("信");
  expect(container.innerHTML.includes("mailto:")).toBe(false);
});

it("shows a wikilink label without resolving a file", () => {
  const { container } = render(
    <MarkdownView
      value={doc([
        {
          t: "paragraph",
          inline: [
            {
              t: "wikilink",
              target: "note.md",
              embed: false,
              alias: "别名",
              src: span,
            },
            {
              t: "wikilink",
              target: "img.png",
              embed: true,
              src: span,
            },
          ],
          src: span,
        },
      ])}
    />,
  );
  const labels = [...container.querySelectorAll("[data-wikilink]")].map(
    (node) => node.textContent,
  );
  expect(labels).toEqual(["别名", "img.png"]);
  expect(container.querySelector("img")).toBeNull();
});

it("renders the other block kinds from their fields", () => {
  const blocks: readonly MdBlock[] = [
    {
      t: "heading",
      level: 2,
      id: "intro",
      inline: [text("标题")],
      src: span,
    },
    {
      t: "list",
      ordered: true,
      start: 4,
      items: [
        {
          blocks: [{ t: "paragraph", inline: [text("项")], src: span }],
          src: span,
          checked: true,
        },
      ],
      src: span,
    },
    {
      t: "quote",
      callout: "注",
      blocks: [{ t: "paragraph", inline: [text("引")], src: span }],
      src: span,
    },
    { t: "code", lang: "ts", code: "const n = 1;", src: span },
    { t: "hr", src: span },
    {
      t: "table",
      align: ["c"],
      head: [[text("列")]],
      rows: [[[text("格")]]],
      src: span,
    },
    {
      t: "footnote_def",
      identifier: "n1",
      blocks: [{ t: "paragraph", inline: [text("注脚")], src: span }],
      src: span,
    },
    {
      t: "paragraph",
      inline: [
        { t: "em", c: [text("斜")], src: span },
        { t: "strong", c: [text("粗")], src: span },
        { t: "code", v: "c", src: span },
        { t: "footnote_ref", identifier: "n1", src: span },
        { t: "br", src: span },
      ],
      src: span,
    },
  ];
  const { container } = render(<MarkdownView value={blocks} />);
  expect(container.querySelector("h2")?.id).toBe("intro");
  expect(container.querySelector("ol")?.getAttribute("start")).toBe("4");
  const box = container.querySelector("input");
  expect(box?.getAttribute("disabled")).not.toBeNull();
  expect(container.textContent).toContain("注");
  expect(container.querySelector("code")?.textContent).toBe("const n = 1;");
  expect(container.querySelector("code")?.getAttribute("data-lang")).toBe("ts");
  expect(container.querySelector("hr")).not.toBeNull();
  expect(container.querySelector("th")?.textContent).toBe("列");
  expect(container.querySelector("td")?.style.textAlign).toBe("center");
  expect(
    container.querySelector("[data-footnote-def='n1']")?.textContent,
  ).toContain("注脚");
  expect(container.querySelector("em")?.textContent).toBe("斜");
  expect(container.querySelector("strong")?.textContent).toBe("粗");
  expect(container.querySelector("sup")?.textContent).toBe("n1");
});

function math(tex: string): MdInline {
  return { t: "math", tex, src: span };
}

const span: SourceSpan = { start: 0, end: 1 };

function text(value: string): MdInline {
  return { t: "text", v: value, src: span };
}

function doc(blocks: readonly MdBlock[]): MdDocument {
  return {
    fileId: null,
    title: "",
    revision: "r",
    blocks,
    headings: [],
    links: [],
    truncated: false,
  };
}
