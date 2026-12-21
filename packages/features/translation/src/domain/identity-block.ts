import { isIdentityPlaceholderText } from "./placeholder.js";

export const IDENTITY_PROVIDER_ID = "identity";
export const IDENTITY_MODEL_ID = "identity";

/** 纯公式块不发翻译请求，也不预留额度。 */
export function isIdentityBlock(placeholderText: string): boolean {
  return isIdentityPlaceholderText(placeholderText);
}
