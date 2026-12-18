export type MarkdownOpenErrorCode =
  | "not_found"
  | "permission_denied"
  | "decode_failed"
  | "too_large";

const OPEN_ERROR_COPY: Record<MarkdownOpenErrorCode, string> = {
  not_found: "找不到这个文件，可能已被移动或删除",
  permission_denied: "没有权限读取这个文件",
  decode_failed: "无法按 UTF-8 读取这个文件",
  too_large: "文件超过大小上限，无法打开",
};

export function markdownOpenErrorCopy(code: MarkdownOpenErrorCode): string {
  return OPEN_ERROR_COPY[code];
}

export function isMarkdownOpenErrorCode(
  value: string,
): value is MarkdownOpenErrorCode {
  return (
    value === "not_found" ||
    value === "permission_denied" ||
    value === "decode_failed" ||
    value === "too_large"
  );
}
