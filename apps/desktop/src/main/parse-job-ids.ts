export type ParseJobIds = {
  next(): string;
};

/** 每次识别 / 解析调用派生独立 jobId，避免多页或重试共用同一个预留键。 */
export function createParseJobIds(prefix = "parse"): ParseJobIds {
  const state = { n: 0 };
  return {
    next() {
      state.n += 1;
      return `${prefix}-${String(state.n)}`;
    },
  };
}
