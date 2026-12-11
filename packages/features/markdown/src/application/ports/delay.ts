export type DelayHandle = {
  cancel(): void;
};

/**
 * 去抖等待。application 不能导入 node:timers，时长由调用方传入。
 */
export type Delay = {
  after(ms: number, run: () => void | Promise<void>): DelayHandle;
};
