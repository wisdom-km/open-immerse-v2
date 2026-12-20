import type { Result } from "@oi/kernel";

export type AuthScheme = "bearer" | "x-api-key" | "x-goog-api-key";

export function headersHaveSecret(
  headers: Readonly<Record<string, string>>,
): boolean {
  for (const value of Object.values(headers)) {
    if (value.length > 0) {
      return true;
    }
  }
  return false;
}

export function mergeHeaders(
  auth: Readonly<Record<string, string>>,
  extra: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...extra, ...auth, "content-type": "application/json" };
}

export function authorizeFailed(
  error: "host_not_allowed" | "secret_missing",
): Result<never, "host_not_allowed" | "secret_missing"> {
  return { ok: false, error };
}
