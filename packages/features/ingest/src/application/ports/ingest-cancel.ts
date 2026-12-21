/**
 * 取消令牌只看 aborted。
 * core 的 lib 没有 DOM，不能写 AbortSignal 这个名字（G14）。
 * 真实的 AbortSignal 结构上满足本类型。
 */
export type IngestCancel = {
  readonly aborted: boolean;
};

export function ingestCancelled(signal: IngestCancel | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
