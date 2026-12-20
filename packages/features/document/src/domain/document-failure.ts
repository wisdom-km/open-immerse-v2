export type DocumentCode = "rejected" | "not_found" | "page_mismatch";

export type DocumentFailure = {
  readonly code: DocumentCode;
  readonly message: string;
};

const MESSAGES: Record<DocumentCode, string> = {
  rejected: "文档请求失败",
  not_found: "没有这篇文献的采用版块",
  page_mismatch: "识别页与文字层页不一致",
};

export function documentFailure(code: DocumentCode): DocumentFailure {
  return { code, message: MESSAGES[code] };
}
