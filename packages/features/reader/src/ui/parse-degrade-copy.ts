import type { ParseCapabilityView } from "./reader-client.js";

export const PARSE_UNCONFIGURED_SENTENCE = "AI 服务尚未配置。";

export function parseDegradeSentence(view: ParseCapabilityView): string {
  if (view.ok && view.state === "unconfigured") {
    return PARSE_UNCONFIGURED_SENTENCE;
  }
  return "";
}
