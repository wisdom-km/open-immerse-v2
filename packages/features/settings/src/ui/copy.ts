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

export function settingsErrorCopy(code: string): string {
  if (code === "storage_corrupt") {
    return SETTINGS_STORAGE_CORRUPT;
  }
  if (code === "secret_unavailable") {
    return SETTINGS_SECRET_UNAVAILABLE;
  }
  return SETTINGS_SAVE_FAILED;
}
