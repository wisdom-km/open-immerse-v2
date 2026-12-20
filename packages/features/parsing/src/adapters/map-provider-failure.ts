import type {
  BudgetRefusal,
  ProviderFailure,
} from "../application/ports/provider-call.js";

import {
  parsingFailure,
  type ParsingFailure,
} from "../domain/parsing-failure.js";

export function mapProviderFailure(failure: ProviderFailure): ParsingFailure {
  if (failure.kind === "timeout") {
    return parsingFailure("cancelled", false);
  }
  return parsingFailure("provider_failed", failure.retryable);
}

export function mapBudgetRefusal(refusal: BudgetRefusal): ParsingFailure {
  if (refusal.code === "budget_exhausted") {
    return parsingFailure("budget_exhausted");
  }
  return parsingFailure("provider_failed", false);
}

export function abortedFailure(): ParsingFailure {
  return parsingFailure("cancelled");
}
