import type { Note } from "@oi/contracts";

export function exportNotesMarkdown(
  documentId: string,
  notes: readonly Note[],
): string {
  const lines = [`# 笔记`, ``, `文献 \`${documentId.slice(0, 8)}\``, ``];
  for (const note of notes) {
    lines.push(...noteSection(note), ``);
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function noteSection(note: Note): string[] {
  const block =
    note.anchor.blockId === null ? "无块号" : `块 ${note.anchor.blockId}`;
  const status =
    note.anchorStatus === "needs_reanchor" ? "待重新定位" : "已定位";
  const tags = note.tags.length === 0 ? "无" : note.tags.join("、");
  return [
    `## 原文第 ${String(note.anchor.page)} 页 · ${block}`,
    ``,
    `- 状态：${status}`,
    `- 标签：${tags}`,
    ``,
    `> ${quoteLines(note.quote)}`,
    ``,
    note.body,
  ];
}

function quoteLines(quote: string): string {
  return quote.replaceAll("\n", "\n> ");
}
