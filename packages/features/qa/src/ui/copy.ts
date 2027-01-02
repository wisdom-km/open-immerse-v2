export const QA_TITLE = "问答";
export const QA_ASK = "提问";
export const QA_NEW_CHAT = "新对话";
export const QA_QUESTION_LABEL = "问题";
export const QA_QUOTE_LABEL = "引文";
export const QA_STOP = "停止生成";
export const QA_UNVERIFIED = "未核对";
export const QA_NOT_CONFIGURED = "还没有选问答服务";
export const QA_GO_SETTINGS = "去设置";
export const QA_CONSENT = "需要同意向服务商发送问答上下文";
export const QA_EGRESS_REFUSED = "已拒绝向外发送问答上下文";
export const QA_BUDGET = "已达上限";
export const QA_BUDGET_UNSET = "尚未设置预算上限";
export const QA_FAILED = "回答没有生成";
export const QA_CANCELLED = "已停止生成";
export const QA_COMPLETED = "回答已完成";
export const QA_EMPTY = "选中文字后提问，或在下方输入问题";

export function jumpCitationLabel(page: number, excerpt: string): string {
  const tail = excerpt.trim().length > 0 ? ` ${excerpt.trim()}` : "";
  return `跳到第 ${String(page)} 页${tail}`;
}

export function jumpedToPage(page: number): string {
  return `已跳到第 ${String(page)} 页`;
}
