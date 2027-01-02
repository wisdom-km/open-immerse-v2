export type StreamingSplit = Readonly<{
  closedText: string;
  unclosedTail: string;
  closedBlocks: readonly string[];
}>;

/**
 * 把流式 Markdown 切成已闭合块与未闭合尾部。
 * 未配对的 `$` / `$$` 留在尾部，不当成公式（AC-47）。
 * markdown 切片尚未导出 `splitStreaming`，本函数按同一公式配对规则切分。
 */
export function splitStreaming(text: string): StreamingSplit {
  const mathAt = unclosedMathStart(text);
  const stable = mathAt === null ? text : text.slice(0, mathAt);
  const mathTail = mathAt === null ? "" : text.slice(mathAt);
  const breakAt = stable.lastIndexOf("\n\n");
  if (breakAt === -1) {
    return {
      closedText: "",
      unclosedTail: stable + mathTail,
      closedBlocks: [],
    };
  }
  const closedText = stable.slice(0, breakAt);
  const openParagraph = stable.slice(breakAt + 2);
  return {
    closedText,
    unclosedTail: openParagraph + mathTail,
    closedBlocks: closedParagraphs(closedText),
  };
}

export function closedAnswerBlocks(text: string): readonly string[] {
  return closedParagraphs(text);
}

function closedParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function unclosedMathStart(text: string): number | null {
  const display = lastUnclosedDisplay(text);
  if (display !== null) {
    return display;
  }
  return lastUnclosedInline(text);
}

function lastUnclosedDisplay(text: string): number | null {
  let openAt: number | null = null;
  let index = 0;
  while (index < text.length - 1) {
    if (
      text[index] === "$" &&
      text[index + 1] === "$" &&
      !inCode(text, index)
    ) {
      openAt = openAt === null ? index : null;
      index += 2;
      continue;
    }
    index += 1;
  }
  return openAt;
}

function lastUnclosedInline(text: string): number | null {
  let openAt: number | null = null;
  let index = 0;
  while (index < text.length) {
    if (
      text[index] === "$" &&
      text[index + 1] !== "$" &&
      (index === 0 || text[index - 1] !== "$") &&
      !inCode(text, index)
    ) {
      openAt = openAt === null ? index : null;
    }
    index += 1;
  }
  return openAt;
}

function inCode(text: string, index: number): boolean {
  const before = text.slice(0, index);
  const fences = before.split("```").length - 1;
  return fences % 2 === 1;
}
