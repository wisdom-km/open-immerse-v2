import type { Result } from "@oi/kernel";

/** v2 不实现账号系统。ARCHITECTURE §7.9.5、PRD AC-94 ③。 */
export function authorizeAccountToken(): Result<never, "not_in_v2"> {
  return { ok: false, error: "not_in_v2" };
}
