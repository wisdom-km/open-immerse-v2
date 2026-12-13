/**
 * 取消令牌只看 aborted。
 * core 的 lib 没有 DOM，不能写 AbortSignal 这个名字（G14）。
 * 真实的 AbortSignal 结构上满足本类型。它不穿过 index.ts 的用例入参。
 */
export type MdReadSignal = {
  readonly aborted: boolean;
};
