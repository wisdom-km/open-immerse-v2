import type { MdReadSignal } from "./md-read-signal.js";

export type PathPick =
  | { readonly kind: "chosen"; readonly filePath: string }
  | { readonly kind: "cancelled" };

/** 系统打开对话框。由 desktop main 注入，切片里不导入 electron。 */
export type PathPicker = {
  pick(signal: MdReadSignal): Promise<PathPick>;
};
