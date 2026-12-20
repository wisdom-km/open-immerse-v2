/**
 * 打开文件后的渲染保护。上限由调用方传入，这里不写待定标的默认值。
 * 超过标题预算时拒绝整篇，避免大纲和正文一次挂上过多节点。
 */
export function overHeadingBudget(
  headingCount: number,
  maxHeadings: number,
): boolean {
  if (!Number.isFinite(maxHeadings) || maxHeadings < 0) {
    return headingCount > 0;
  }
  return headingCount > maxHeadings;
}

/** 在完整解析前按 ATX 标题行做廉价计数，避免标题密集文本先走完整棵树。 */
export function countAtxHeadings(text: string): number {
  let count = 0;
  let lineStart = 0;
  for (let index = 0; index <= text.length; index += 1) {
    if (index < text.length && text.charCodeAt(index) !== 10) {
      continue;
    }
    if (isAtxHeadingLine(text, lineStart, index)) {
      count += 1;
    }
    lineStart = index + 1;
  }
  return count;
}

function isAtxHeadingLine(text: string, start: number, end: number): boolean {
  let index = start;
  let indent = 0;
  while (index < end && text.charCodeAt(index) === 32 && indent < 3) {
    index += 1;
    indent += 1;
  }
  let marks = 0;
  while (index < end && text.charCodeAt(index) === 35 && marks < 6) {
    index += 1;
    marks += 1;
  }
  if (marks === 0) {
    return false;
  }
  if (index >= end) {
    return true;
  }
  const next = text.charCodeAt(index);
  return next === 32 || next === 9;
}
