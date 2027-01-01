export const TERMS_TITLE = "术语";
export const TERMS_CLOSE = "关闭";
export const TERMS_FILTER_LABEL = "筛选术语";
export const TERMS_SCOPE_ALL = "全部";
export const TERMS_SCOPE_OUT = "未入表";
export const TERMS_SCOPE_IN = "已入表";
export const TERMS_SORT_LABEL = "排序";
export const TERMS_SORT_FREQUENCY = "频次";
export const TERMS_SORT_FIRST = "出现顺序";
export const TERMS_SORT_ALPHA = "字母";
export const TERMS_UNTRANSLATED = "（未译）";
export const TERMS_KEEP_ORIGINAL = "（不译）";
export const TERMS_IN_GLOSSARY = "已在术语表";
export const TERMS_EMPTY = "没有找到术语";
export const TERMS_BACK = "全部术语";
export const TERMS_JUMP = "跳到首次出现";
export const TERMS_ADD = "加入术语表";
export const TERMS_SAVE = "保存";
export const TERMS_TARGET_LABEL = "译名";
export const TERMS_NOTE_LABEL = "备注";
export const TERMS_BLANK_TARGET = "译名不能为空";
export const TERMS_EDIT_TARGET = "修改译名";
export const TERMS_ADD_FAILED = "没有加入术语表";
export const TERMS_UPDATE_FAILED = "没有保存译名";
export const TERMS_DELETE_FAILED = "没有从术语库删除";
export const TERMS_GLOSSARY_LOAD_FAILED = "术语表没有读出来";
export const TERMS_DELETE = "从术语库删除…";
export const TERMS_DELETE_CONFIRM = "删除";
export const TERMS_CANCEL = "取消";
export const TERMS_RETRANSLATE = "重译本文以统一译名";
export const TERMS_DECLINED = "还没有抽取术语";
export const TERMS_EXTRACT = "抽取术语…";
export const TERMS_NOT_CONFIGURED = "还没有选术语抽取服务";
export const TERMS_GO_SETTINGS = "去设置";
export const TERMS_RETRY = "重试";
export const TERMS_CANCEL_EXTRACT = "取消抽取";
export const TERMS_CONSENT_ONCE = "本次同意";
export const TERMS_CONSENT_ALWAYS = "以后都同意此服务商";
export const TERMS_SENDS = "只发文字层文本";
export const TERMS_NO_PDF = "不上传原 PDF";
export const TERMS_COST_UNKNOWN = "未知";
export const TERMS_LOAD_FAILED = "术语没有读出来";
export const TERMS_NO_TEXT = "这一页没有可用的文字层（扫描件），无法抽取术语";
export const TERMS_CONFLICT_PREFIX = "术语表里已有译名：";
export const TERMS_FIRST_PAGE = "首次";
export const TERMS_COUNT_UNIT = "次";
export const TERMS_CONSENT_TITLE = "抽取术语前确认";
export const TERMS_DELETE_TITLE = "从术语库删除";
export const TERMS_ESTIMATE = "估算";
export const TERMS_REQUESTS = "请求次数";
export const TERMS_TOKENS = "tokens";
export const TERMS_COST = "费用";
export const TERMS_PAPER_CAP = "每篇上限";
export const TERMS_MONTH_LEFT = "本月剩余";
export const TERMS_VENDOR = "服务商";
export const TERMS_MODEL = "模型";

export function extractingCopy(pagesDone: number, pagesTotal: number): string {
  return `正在从文字层抽取术语 · 第 ${String(pagesDone)} / ${String(pagesTotal)} 页`;
}

export function failedCopy(reason: string): string {
  return `术语抽取没完成（${reason}），已抽到的保留`;
}

export function budgetPaperCopy(cost: string, cap: string): string {
  return `这篇预计约 ${cost}，超过每篇上限 ${cap}，没有抽取`;
}

export const TERMS_BUDGET_MONTH = "本月术语抽取预算已用完";

export function deletePrompt(surface: string): string {
  return `从术语库删除「${surface}」？之后的翻译不再统一这个译名；已有译文不变。`;
}

export function firstPageCopy(page: number): string {
  return `${TERMS_FIRST_PAGE} p.${String(page)}`;
}

export function countCopy(count: number): string {
  return `${String(count)} ${TERMS_COUNT_UNIT}`;
}

export function failureReason(
  kind: "network" | "model_error" | "budget_exhausted",
): string {
  if (kind === "network") {
    return "网络问题";
  }
  if (kind === "model_error") {
    return "模型出错";
  }
  return "预算已用完";
}
