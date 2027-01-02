export type SelectionBBox = Readonly<{
  x: number;
  y: number;
  width: number;
  height: number;
}>;

export type ReaderSelection = Readonly<{
  text: string;
  page?: number;
  sourceBlockId?: string;
  bbox?: SelectionBBox;
}>;

export type SelectionAnchor = Readonly<{
  top: number;
  left: number;
}>;

export function readReaderSelection(
  root: ParentNode | null,
): ReaderSelection | undefined {
  const selection = activeSelection(root);
  if (selection === undefined) {
    return undefined;
  }
  const text = selection.toString().trim();
  const node = selection.anchorNode;
  const element =
    node instanceof HTMLElement ? node : (node?.parentElement ?? null);
  if (element === null) {
    return { text };
  }
  return selectionFromElement(text, selection, element);
}

function activeSelection(root: ParentNode | null): Selection | undefined {
  const selection = window.getSelection();
  if (
    selection === null ||
    selection.isCollapsed ||
    selection.rangeCount === 0 ||
    selection.toString().trim() === ""
  ) {
    return undefined;
  }
  const node = selection.anchorNode;
  if (!(node instanceof Node) || root === null || !root.contains(node)) {
    return undefined;
  }
  return selection;
}

function selectionFromElement(
  text: string,
  selection: Selection,
  element: HTMLElement,
): ReaderSelection {
  const pageNode = element.closest("[data-page]");
  const blockNode = element.closest("[data-source-block]");
  const page = pageNumber(pageNode);
  const sourceBlockId =
    blockNode?.getAttribute("data-source-block") ?? undefined;
  const bbox = selectionBBox(selection, pageNode);
  return {
    text,
    ...(page === undefined ? {} : { page }),
    ...(sourceBlockId === undefined || sourceBlockId === ""
      ? {}
      : { sourceBlockId }),
    ...(bbox === undefined ? {} : { bbox }),
  };
}

export function selectionAnchor(): SelectionAnchor | undefined {
  const selection = window.getSelection();
  if (selection === null || selection.rangeCount === 0) {
    return undefined;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return clampSelectionAnchor({ top: 0, left: 0 });
  }
  return clampSelectionAnchor({ top: rect.bottom, left: rect.left });
}

export function clampSelectionAnchor(
  anchor: SelectionAnchor,
  viewport: { readonly width: number; readonly height: number } = {
    width: window.innerWidth,
    height: window.innerHeight,
  },
  size: { readonly width: number; readonly height: number } = {
    width: 220,
    height: 40,
  },
  margin = 8,
): SelectionAnchor {
  const maxLeft = Math.max(margin, viewport.width - size.width - margin);
  const maxTop = Math.max(margin, viewport.height - size.height - margin);
  return {
    left: Math.min(Math.max(anchor.left, margin), maxLeft),
    top: Math.min(Math.max(anchor.top, margin), maxTop),
  };
}

function selectionBBox(
  selection: Selection,
  pageNode: Element | null,
): SelectionBBox | undefined {
  if (pageNode === null || selection.rangeCount === 0) {
    return undefined;
  }
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  const pageRect = pageNode.getBoundingClientRect();
  return {
    x: rect.left - pageRect.left,
    y: rect.top - pageRect.top,
    width: rect.width,
    height: rect.height,
  };
}

function pageNumber(node: Element | null): number | undefined {
  const raw = node?.getAttribute("data-page");
  if (raw === null || raw === undefined) {
    return undefined;
  }
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : undefined;
}
