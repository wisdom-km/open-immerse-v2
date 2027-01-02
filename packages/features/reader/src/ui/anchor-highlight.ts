const HIT_CLASS = "oi-reader-anchor-hit";
const HIT_MS = 1200;

export function highlightAnchor(input: {
  readonly page: number;
  readonly blockId?: string | null;
}): void {
  clearAnchorHits();
  const pageNode = document.querySelector(
    `[data-page="${String(input.page)}"]`,
  );
  markHit(pageNode);
  pageNode?.scrollIntoView();
  if (
    input.blockId === undefined ||
    input.blockId === null ||
    input.blockId === ""
  ) {
    scheduleClear();
    return;
  }
  const blockNode = document.querySelector(
    `[data-source-block="${cssEscape(input.blockId)}"]`,
  );
  markHit(blockNode);
  blockNode?.scrollIntoView();
  scheduleClear();
}

function markHit(node: Element | null): void {
  if (node instanceof HTMLElement) {
    node.classList.add(HIT_CLASS);
  }
}

function clearAnchorHits(): void {
  for (const node of document.querySelectorAll(`.${HIT_CLASS}`)) {
    node.classList.remove(HIT_CLASS);
  }
}

function scheduleClear(): void {
  window.setTimeout(() => {
    clearAnchorHits();
  }, HIT_MS);
}

function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/"/g, '\\"');
}
