export type MdFileCode =
  | "not_found"
  | "not_markdown"
  | "permission_denied"
  | "decode_failed"
  | "too_large"
  | "outside_vault"
  | "cancelled";

export type MdFileFailure = {
  readonly code: MdFileCode;
  readonly message: string;
};

const MESSAGES: Record<MdFileCode, string> = {
  not_found: "找不到文件",
  not_markdown: "不是 Markdown 文件",
  permission_denied: "没有读取权限",
  decode_failed: "无法按 UTF-8 读取",
  too_large: "文件超过大小上限",
  outside_vault: "路径在根目录之外",
  cancelled: "已取消",
};

export function mdFileFailure(code: MdFileCode): MdFileFailure {
  return { code, message: MESSAGES[code] };
}
