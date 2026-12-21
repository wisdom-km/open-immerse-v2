import type { Result } from "@oi/kernel";

import { TERM_CAPABILITY } from "../domain/versions.js";
import type { TermUseCaseError } from "./errors.js";
import type { TermUseCaseDeps } from "./use-case-deps.js";
import type { TermExtractionConfig } from "./ports/term-config.js";

export function requireConfigured(
  deps: TermUseCaseDeps,
): Result<TermExtractionConfig, TermUseCaseError> {
  const config = deps.config.current();
  if (config === undefined) {
    return { ok: false, error: { code: "provider_not_configured" } };
  }
  return { ok: true, value: config };
}

export async function checkEgressOrRefuse(
  deps: TermUseCaseDeps,
  config: TermExtractionConfig,
): Promise<Result<true, TermUseCaseError>> {
  const decision = await deps.egress.check({
    vendorId: config.vendorId,
    capability: TERM_CAPABILITY,
    host: config.host,
  });
  if (decision === "refused") {
    return { ok: false, error: { code: "egress_refused" } };
  }
  if (decision === "ask") {
    return { ok: false, error: { code: "consent_required" } };
  }
  return { ok: true, value: true };
}
