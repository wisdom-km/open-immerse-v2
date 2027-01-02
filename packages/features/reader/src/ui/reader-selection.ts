export type ReaderSelection = Readonly<{
  text: string;
  page?: number;
  sourceBlockId?: string;
}>;

export type SelectionAnchor = Readonly<{
  top: number;
  left: number;
}>;

export function readReaderSelection(
  root: ParentNode | null,
): ReaderSelection | undefined {
  const selection = window.getSelection();
  if (
    selection === null ||
    selection.isCollapsed ||
    selection.rangeCount === 0
  ) {
    return undefined;
  }
  const text = selection.toString().trim();
  if (text === "") {
    return undefined;
  }
  const node = selection.anchorNode;
  if (!(node instanceof Node) || root === null || !root.contains(node)) {
    return undefined;
  }
  const element = node instanceof HTMLElement ? node : node.parentElement;
  if (element === null) {
    return { text };
  }
  const pageNode = element.closest("[data-page]");
  const blockNode = element.closest("[data-source-block]");
  const page = pageNumber(pageNode);
  const sourceBlockId =
    blockNode?.getAttribute("data-source-block") ?? undefined;
  return {
    text,
    ...(page === undefined ? {} : { page }),
    ...(sourceBlockId === undefined || sourceBlockId === ""
      ? {}
      : { sourceBlockId }),
  };
}

export function selectionAnchor(): SelectionAnchor | undefined {
  const selection = window.getSelection();
  if (selection === null || selection.rangeCount === 0) {
    return undefined;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return { top: 0, left: 0 };
  }
  return { top: rect.bottom, left: rect.left };
}

function pageNumber(node: Element | null): number | undefined {
  const raw = node?.getAttribute("data-page");
  if (raw === null || raw === undefined) {
    return undefined;
  }
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : undefined;
}
