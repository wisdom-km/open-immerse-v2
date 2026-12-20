export type TimeWindow = "document" | "day" | "month" | "all";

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
  if (window === "day") {
    return utcDayKey(createdAtMs) === utcDayKey(nowMs);
  }
  return utcMonthKey(createdAtMs) === utcMonthKey(nowMs);
}
