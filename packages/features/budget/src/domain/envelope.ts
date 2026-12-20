import type { BudgetEnvelope } from "@oi/contracts";

export function envelopeFromCaps(
  maxRequests: number,
  maxTokens?: number,
): BudgetEnvelope {
  if (maxTokens === undefined) {
    return { maxRequests };
  }
  return { maxRequests, maxTokens };
}

export function envelopeExhausted(
  envelope: BudgetEnvelope,
  usedRequests: number,
  usedTokens: number,
): boolean {
  if (usedRequests >= envelope.maxRequests) {
    return true;
  }
  return envelope.maxTokens !== undefined && usedTokens >= envelope.maxTokens;
}
