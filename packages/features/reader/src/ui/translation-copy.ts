export const NOTICE_BUDGET_EXHAUSTED =
  "已达上限。当前使用保守「占位」默认预算上限（每小时 20 次 / 每日 100 次 / 单篇 200 页）。";
export const NOTICE_BUDGET_CAP_UNSET =
  "尚未设置预算上限。当前使用保守「占位」默认预算上限（每小时 20 次 / 每日 100 次 / 单篇 200 页）。";
export const NOTICE_PROVIDER = "AI 服务尚未配置。";
export const NOTICE_CONSENT = "需要同意发送数据才能翻译。";
export const NOTICE_EGRESS = "已拒绝向外发送数据，翻译不可用。";
export const NOTICE_CANCELLED = "已取消翻译。";
export const NOTICE_NETWORK = "翻译暂时不可用，请稍后重试。";
export const NOTICE_READ_FAILED = "现在读不到译文。";
export const NOTICE_DISMISS = "关闭";
export const TASK_EMPTY = "没有进行中的任务";
export const TASK_CANCEL = "取消翻译";
export const TASK_RECOGNIZE = "识别";
export const TASK_TRANSLATE = "翻译";
export const RETRANSLATING = "正在重译…";
export const RETRANSLATE = "重译";
export const RETRY = "重试";

export function progressLabel(
  step: "recognize" | "translate",
  done: number,
  total: number,
  unit: "pages" | "blocks" = "pages",
): string {
  const name = step === "recognize" ? TASK_RECOGNIZE : TASK_TRANSLATE;
  const suffix = unit === "blocks" ? "块" : "页";
  return `${name} ${String(done)} / ${String(total)} ${suffix}`;
}

export function progressComplete(
  step: "recognize" | "translate",
  done: number,
  total: number,
): boolean {
  return step === "translate" && total > 0 && done >= total;
}

export function noticeForCode(code: string): string {
  switch (code) {
    case "budget_exhausted":
      return NOTICE_BUDGET_EXHAUSTED;
    case "budget_cap_unset":
      return NOTICE_BUDGET_CAP_UNSET;
    case "provider_not_configured":
      return NOTICE_PROVIDER;
    case "consent_required":
    case "consent_denied":
      return NOTICE_CONSENT;
    case "egress_refused":
      return NOTICE_EGRESS;
    case "cancelled":
    case "rejected":
      return NOTICE_CANCELLED;
    case "already_retranslating":
      return NOTICE_NETWORK;
    case "not_found":
    case "revision_stale":
    case "handler_threw":
    case "sender_rejected":
    case "invalid_payload":
      return NOTICE_READ_FAILED;
    default:
      return NOTICE_NETWORK;
  }
}

export function noticeAllowsSettings(code: string): boolean {
  return (
    code === "provider_not_configured" ||
    code === "consent_required" ||
    code === "consent_denied" ||
    code === "egress_refused"
  );
}

export function isConsentStop(code: string): boolean {
  return (
    code === "consent_required" ||
    code === "consent_denied" ||
    code === "egress_refused" ||
    code === "cancelled" ||
    code === "rejected"
  );
}
