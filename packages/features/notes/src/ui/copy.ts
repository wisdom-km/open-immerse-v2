export const NOTES_REANCHOR = "待重新定位";
export const NOTES_QUOTE_LABEL = "原文引文";
export const NOTES_JUMP = "跳到出处";
export const NOTES_EDIT = "编辑笔记";
export const NOTES_SAVE = "保存笔记";
export const NOTES_DELETE = "删除笔记";
export const NOTES_CANCEL = "取消";
export const NOTES_SAVED = "已保存";
export const NOTES_DELETED = "已删除";
export const NOTES_SAVE_FAILED = "保存失败";
export const NOTES_DELETE_FAILED = "删除失败";
export const NOTES_DELETE_PROMPT =
  "删除后不能恢复。原文引文与笔记正文都会去掉。";
export const NOTES_PANEL_LABEL = "笔记";
export const NOTES_BODY_LABEL = "笔记正文";

export function notesEmptyHint(
  platform = typeof navigator === "undefined" ? "" : navigator.platform,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
): string {
  const mac =
    /Mac|iPhone|iPad|iPod/.test(platform) || /Mac OS X/.test(userAgent);
  return mac ? "选中文字后按 ⌘⇧N 写笔记" : "选中文字后按 Ctrl+Shift+N 写笔记";
}
