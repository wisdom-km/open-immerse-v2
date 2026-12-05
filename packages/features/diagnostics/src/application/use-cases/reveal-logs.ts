import type { Result } from "@oi/kernel";

export type RevealFailure = { readonly code: "not_found" };

export function createRevealLogs(deps: {
  readonly reveal: () => boolean;
}): () => Result<{ readonly revealed: true }, RevealFailure> {
  return () => {
    if (!deps.reveal()) {
      return { ok: false, error: { code: "not_found" } };
    }
    return { ok: true, value: { revealed: true } };
  };
}
