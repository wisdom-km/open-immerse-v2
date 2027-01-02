export const SETTINGS_NAV_LABEL = "AI 服务";
export const SETTINGS_BACK_LABEL = "返回";
export const SETTINGS_SAVE_LABEL = "保存";
export const SETTINGS_STATUS_SET = "已设置";
export const SETTINGS_STATUS_UNSET = "未设置";
export const SETTINGS_EMPTY_FIELDS = "还有空着的项。";
export const SETTINGS_SAVE_FAILED = "没有保存。";
export const SETTINGS_STORAGE_CORRUPT = "存储数据无法读取。";
export const SETTINGS_SECRET_UNAVAILABLE = "本机密钥不可用。";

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

export const SETTINGS_ABOUT_LABEL = "关于";
export const DIAG_SECTION_LABEL = "问题诊断";
export const DIAG_EXPORT_LABEL = "导出诊断包…";
export const DIAG_EXPORT_BUSY = "正在打包…";
export const DIAG_INCLUDED =
  "包含：应用版本与平台摘要；设置摘要（无密钥）；用量/错误码计数；阶段耗时；相关哈希与长度。";
export const DIAG_EXCLUDED =
  "不包含：API 密钥与 Authorization；论文正文与译文全文；提示词；绝对路径。";
export const DIAG_DEBUG_LABEL = "调试模式";
export const DIAG_DEBUG_HINT = "最多保留 7 天、总量 50 MB，先到先清";
export const DIAG_DEBUG_ON = "开";
export const DIAG_DEBUG_OFF = "关";
export const DIAG_KEEP_LABEL = "保留";
export const DIAG_DELETE_LABEL = "删除调试日志";
export const DIAG_DEBUG_TITLE = "关闭调试模式";
export const DIAG_DEBUG_BODY =
  "关闭后不再写入调试日志。要删除已经写下的吗？不删除的话，它们会留到满 7 天或 50 MB。";
export const DIAG_CLEAR_LABEL = "清空日志…";
export const DIAG_CLEAR_CONFIRM = "清空日志";
export const DIAG_CANCEL_LABEL = "取消";
export const DIAG_CLEAR_TITLE = "清空日志";
export const DIAG_CLEAR_BODY = "这会删除本机调试日志。";
export const DIAG_LOCATION_LABEL = "日志位置";
export const DIAG_EXPORT_FAILED = "导出没有完成。";
export const DIAG_CLEARED = "调试日志已清空。";
export const DIAG_CLEAR_FAILED = "没有清空。";
export const DIAG_REVEALED = "已打开日志位置。";
export const DIAG_REVEAL_FAILED = "没有找到日志文件夹。";
export const DIAG_SWITCH_FAILED = "没有切换调试模式。";
export const DIAG_STATE_FAILED = "诊断状态没有读到。";

export function exportedCopy(fileName: string): string {
  return `✓ 已导出到 ${fileName}`;
}

export function settingsErrorCopy(code: string): string {
  if (code === "storage_corrupt") {
    return SETTINGS_STORAGE_CORRUPT;
  }
  if (code === "secret_unavailable") {
    return SETTINGS_SECRET_UNAVAILABLE;
  }
  return SETTINGS_SAVE_FAILED;
}
