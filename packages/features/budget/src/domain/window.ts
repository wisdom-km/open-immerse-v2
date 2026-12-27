export type TimeWindow = "hour" | "document" | "day" | "month" | "all";

const HOUR_MS = 60 * 60 * 1000;

export function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function utcMonthKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 7);
}

export function inWindow(
  createdAtMs: number,
  window: TimeWindow,
  nowMs: number,
): boolean {
  if (window === "all" || window === "document") {
    return true;
  }
  if (window === "hour") {
    return createdAtMs <= nowMs && nowMs - createdAtMs < HOUR_MS;
  }
  if (window === "day") {
    return utcDayKey(createdAtMs) === utcDayKey(nowMs);
  }
  return utcMonthKey(createdAtMs) === utcMonthKey(nowMs);
}
