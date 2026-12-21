import type { MdContext, MdDocument } from "@oi/contracts";

import type { MarkdownRenderer } from "../application/ports/markdown-renderer.js";

/** 把整段文字放进一个段落，便于按 UTF-16 偏移插入裁图。 */
export function createFakeMarkdownRenderer(): MarkdownRenderer & {
  calls: { text: string; context: MdContext }[];
} {
  const calls: { text: string; context: MdContext }[] = [];
  return {
    calls,
    render(text, context) {
      calls.push({ text, context });
      return paragraphDocument(text);
    },
  };
}

function paragraphDocument(text: string): MdDocument {
  if (text.length === 0) {
    return emptyDocument();
  }
  return {
    fileId: null,
    title: "",
    revision: "fake",
    blocks: [
      {
        t: "paragraph",
        inline: [
          {
            t: "text",
            v: text,
            src: { start: 0, end: text.length },
          },
        ],
        src: { start: 0, end: text.length },
      },
    ],
    headings: [],
    links: [],
    truncated: false,
  };
}

function emptyDocument(): MdDocument {
  return {
    fileId: null,
    title: "",
    revision: "fake",
    blocks: [],
    headings: [],
    links: [],
    truncated: false,
  };
}
