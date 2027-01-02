export const SETTINGS_NAV_LABEL = "AI 服务";
export const SETTINGS_PRIVACY_LABEL = "隐私与数据";
export const SETTINGS_ABOUT_LABEL = "关于";
export const SETTINGS_BACK_LABEL = "返回";
export const SETTINGS_SAVE_LABEL = "保存";
export const SETTINGS_STATUS_SET = "已设置";
export const SETTINGS_STATUS_UNSET = "未设置";
export const SETTINGS_EMPTY_FIELDS = "还有空着的项。";
export const SETTINGS_SAVE_FAILED = "没有保存。";
export const SETTINGS_STORAGE_CORRUPT = "存储数据无法读取。";
export const SETTINGS_SECRET_UNAVAILABLE = "本机密钥不可用。";
export const SETTINGS_READ_FAILED = "状态没有读到。";

export const SETTINGS_VENDOR_LABEL = "服务商";
export const SETTINGS_FORMAT_LABEL = "接口格式";
export const SETTINGS_BASE_URL_LABEL = "基础地址";
export const SETTINGS_MODEL_LABEL = "模型";
export const SETTINGS_HOSTS_LABEL = "允许的主机";
export const SETTINGS_SECRET_LABEL = "密钥";
export const SETTINGS_FORMAT_UNSET = "未选择";

export const SETTINGS_MULTIMODAL_LABEL = "页面识别";
export const SETTINGS_TRANSLATION_LABEL = "翻译";
export const SETTINGS_TERM_EXTRACTION_LABEL = "术语抽取";
export const SETTINGS_QA_LABEL = "问答";
export const SETTINGS_QA_SECTION_ID = "settings-ai-qa";

export const FORMAT_OPENAI = "openai-chat";
export const FORMAT_ANTHROPIC = "anthropic-messages";
export const FORMAT_GEMINI = "gemini-generate-content";

export const EGRESS_GROUP_LABEL = "数据外发";
export const EGRESS_PROMPT_LABEL = "外发前询问";
export const EGRESS_PROMPT_HINT =
  "开：发送数据前先问你。关：不再询问，直接发送。";
export const EGRESS_PROMPT_ON = "开";
export const EGRESS_PROMPT_OFF = "关";
export const EGRESS_PROMPT_LOADING = "读取中";
export const EGRESS_PROMPT_UNKNOWN = "未读取";
export const EGRESS_PROMPT_CLOSE_TITLE = "关闭外发前询问？";
export const EGRESS_PROMPT_CLOSE_BODY =
  "关闭后，发送数据前不再询问你；此前选了「不允许」或还没同意的功能也会照常发送。你仍可在下方「数据去向」查看。";
export const EGRESS_PROMPT_KEEP = "保持开启";
export const EGRESS_PROMPT_DISABLE = "关闭询问";
export const EGRESS_DEST_GROUP_LABEL = "数据去向";
export const EGRESS_DEST_EMPTY = "还没有服务商收到过数据";
export const EGRESS_NO_PDF = "不会上传原 PDF 文件";
export const EGRESS_WITHDRAW_LABEL = "撤回同意";
export const EGRESS_WITHDRAW_CANCEL = "取消";
export const EGRESS_WITHDRAWN = "已撤回";
export const EGRESS_NOT_GRANTED = "该服务商没有已同意的记录";
export const EGRESS_WITHDRAW_FAILED = "没有撤回。";
export const EGRESS_PROMPT_FAILED = "没有切换外发前询问。";
export const EGRESS_READ_FAILED = "隐私设置没有读到。";
export const EGRESS_BADGE_GRANTED = "已同意";
export const EGRESS_BADGE_DISABLED = "询问已关闭";
export const EGRESS_BADGE_REFUSED = "已拒绝";

export const CONSENT_DENY_LABEL = "不允许";
export const CONSENT_ALLOW_LABEL = "允许";
export const CONSENT_NO_PDF = "不会上传你的原 PDF 文件。";
export const CONSENT_NO_TRAINING = "本应用不把你的文献或模型输出上传用于训练。";
export const CONSENT_SETTINGS_HINT = "可以在设置 › 隐私与数据 查看或关闭询问";
export const CONSENT_ANSWER_FAILED = "没有记下这次选择。";

export function settingsErrorCopy(code: string): string {
  if (code === "storage_corrupt") {
    return SETTINGS_STORAGE_CORRUPT;
  }
  if (code === "secret_unavailable") {
    return SETTINGS_SECRET_UNAVAILABLE;
  }
  if (code === "save_failed") {
    return SETTINGS_SAVE_FAILED;
  }
  return SETTINGS_READ_FAILED;
}

export function settingsSaveErrorCopy(code: string): string {
  if (code === "storage_corrupt") {
    return SETTINGS_STORAGE_CORRUPT;
  }
  if (code === "secret_unavailable") {
    return SETTINGS_SECRET_UNAVAILABLE;
  }
  return SETTINGS_SAVE_FAILED;
}

export function sendKindCopy(kind: string): string {
  if (kind === "region_crop_and_candidates") {
    return "区域裁图与候选文本";
  }
  if (kind === "rendered_page_image") {
    return "我们渲染的页面图";
  }
  if (kind === "text_to_translate") {
    return "待翻译文本";
  }
  if (kind === "qa_context") {
    return "问答上下文";
  }
  if (kind === "text_layer_only") {
    return "只发文字层文本";
  }
  return kind;
}

export function badgeCopy(status: string): string {
  if (status === "granted") {
    return EGRESS_BADGE_GRANTED;
  }
  if (status === "prompt_disabled") {
    return EGRESS_BADGE_DISABLED;
  }
  if (status === "refused") {
    return EGRESS_BADGE_REFUSED;
  }
  return status;
}

export function withdrawTitle(providerName: string): string {
  return `撤回对 ${providerName} 的同意？`;
}

export function withdrawBody(
  providerName: string,
  capabilityNames: readonly string[],
): string {
  const listed = capabilityNames.join("、");
  return `${listed}。撤回后，这些功能下次要向 ${providerName} 发送数据前会重新询问你；在你重新同意之前不会发送。`;
}

export function consentTitle(
  providerName: string,
  isAddition: boolean,
): string {
  if (isAddition) {
    return `${providerName} 还需要接收以下数据`;
  }
  return `允许向 ${providerName} 发送数据？`;
}

export function consentLead(providerName: string): string {
  return `以下功能会把数据发送到 ${providerName}：`;
}
