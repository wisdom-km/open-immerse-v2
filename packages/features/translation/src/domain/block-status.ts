export type TranslationBlockStatus = "success" | "failed" | "retranslating";

export type StatusTransition =
  | Readonly<{ ok: true; status: TranslationBlockStatus }>
  | Readonly<{ ok: false; code: "invalid_transition" }>;

/** 状态转移只允许 retranslating → success / failed，以及首次写入。 */
export function transitionBlockStatus(
  current: TranslationBlockStatus | null,
  next: TranslationBlockStatus,
): StatusTransition {
  if (current === null) {
    return { ok: true, status: next };
  }
  if (current === "retranslating" && next !== "retranslating") {
    return { ok: true, status: next };
  }
  if (current === next) {
    return { ok: true, status: next };
  }
  return { ok: false, code: "invalid_transition" };
}
