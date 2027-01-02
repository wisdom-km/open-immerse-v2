import type { Result } from "@oi/kernel";

import { QA_CAPABILITY } from "../domain/versions.js";
import type { QaUseCaseError } from "./errors.js";
import type { QaProviderConfig } from "./ports/qa-config.js";
import type { QaUseCaseDeps } from "./use-case-deps.js";

export function requireConfigured(
  deps: QaUseCaseDeps,
): Result<QaProviderConfig, QaUseCaseError> {
  const config = deps.config.current();
  if (config === undefined) {
    return { ok: false, error: { code: "provider_not_configured" } };
  }
  return { ok: true, value: config };
}

export async function checkEgressOrRefuse(
  deps: QaUseCaseDeps,
  config: QaProviderConfig,
): Promise<Result<true, QaUseCaseError>> {
  const decision = await deps.egress.check({
    vendorId: config.vendorId,
    capability: QA_CAPABILITY,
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
