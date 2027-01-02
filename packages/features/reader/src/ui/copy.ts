export const MISSING_DOCUMENT = "文献库里没有这篇文献。";
export const UNREADABLE_PDF = "现在读不到这份 PDF。";
export const LOST_PLACE = "没能读到上次的位置，已从第 1 页开始";
export const ERROR_TITLE = "无法打开此文件";
export const BACK_LABEL = "返回文献库";
export const BACK_TOOLTIP = "返回文献库";

export function pageLabel(page: number, pageCount: number): string {
  return `第 ${String(page)} / ${String(pageCount)} 页`;
}

export function pageCountNote(pageCount: number): string {
  return `共 ${String(pageCount)} 页`;
}

export function zoomSpoken(percent: number): string {
  return `${String(percent)}%`;
}

export const VIEW_EMPTY_COPY = "这篇论文还没有译文。可以先读原文文字层";
export const VIEW_ORIGINAL_LINK_WIN = "切到原文（Ctrl+1）";
export const VIEW_ORIGINAL_LINK_MAC = "切到原文（⌘1）";
export const TERMS_TOGGLE_LABEL = "术语";
export const SIDEBAR_TOGGLE_LABEL = "侧栏";
export const TOOLBAR_REGION_LABEL = "工具栏";
export const PDF_REGION_LABEL = "PDF 栏";
export const TRANSLATION_REGION_LABEL = "译文栏";
export const SIDEBAR_REGION_LABEL = "侧栏";
export const NOTES_TAB_LABEL = "笔记";
export const QA_TAB_LABEL = "问答";
export const TERMS_TAB_LABEL = "术语";
export const SIDE_TABLIST_LABEL = "侧栏面板";
export const WRITE_NOTE_LABEL = "写笔记";
export const ASK_AI_LABEL = "问 AI";
export const COPY_LABEL = "复制";
export const SELECTION_TOOLBAR_LABEL = "选区操作";
