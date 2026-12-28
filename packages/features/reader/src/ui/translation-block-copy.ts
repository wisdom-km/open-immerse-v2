import type { TranslationFailureKind } from "./translation-types.js";

export function previousFailureLine(kind: TranslationFailureKind): string {
  switch (kind) {
    case "check_failed":
      return "重译未成功（校验没过），仍显示上一版 · 重试";
    case "network":
      return "重译未成功（网络问题），仍显示上一版 · 重试";
    case "model_error":
      return "重译未成功（模型出错），仍显示上一版 · 重试";
    case null:
      return "重译未成功，仍显示上一版 · 重试";
  }
}

export function neverSucceededLine(kind: TranslationFailureKind): string {
  switch (kind) {
    case "check_failed":
      return "未翻译（校验没过）· 重译";
    case "network":
      return "未翻译（网络问题）· 重译";
    case "model_error":
      return "未翻译（模型出错）· 重译";
    case null:
      return "未翻译 · 重译";
  }
}

export function failureDetail(kind: TranslationFailureKind): string {
  switch (kind) {
    case "check_failed":
      return "新译文里的公式、数字或引用编号和原文对不上，已丢弃。可以再试一次。";
    case "network":
      return "没连上翻译服务或超时。请检查网络后重试。";
    case "model_error":
      return "翻译服务返回了错误或看不懂的结果。可以重试，或到设置 › 模型来源 换一个翻译服务 / 改选本地。";
    case null:
      return "";
  }
}
