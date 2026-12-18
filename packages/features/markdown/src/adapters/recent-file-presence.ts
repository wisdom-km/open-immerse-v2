import { statSync } from "node:fs";

import type { RecentPresence } from "../application/ports/recent-store.js";

/** 只有 ENOENT 是明确不存在。没有权限或打不开都不是丢失。 */
export function filePresence(filePath: string): RecentPresence {
  try {
    statSync(filePath);
    return "found";
  } catch (error) {
    return presenceFromErrno(errnoOf(error));
  }
}

export function presenceFromErrno(code: string): RecentPresence {
  if (code === "ENOENT") {
    return "absent";
  }
  return "unreadable";
}

function errnoOf(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return "";
  }
  const code = error.code;
  return typeof code === "string" ? code : "";
}
