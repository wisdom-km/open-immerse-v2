import type { SetEgressPromptEnabledInput } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { EgressStore } from "../ports/egress-store.js";

export type SetEgressPromptEnabled = (
  input: SetEgressPromptEnabledInput,
) => Result<Readonly<{ enabled: boolean }>, never>;

export function createSetEgressPromptEnabled(deps: {
  readonly store: EgressStore;
}): SetEgressPromptEnabled {
  return (input) => {
    deps.store.setPromptEnabled(input.enabled);
    const read = deps.store.promptEnabled();
    return {
      ok: true,
      value: { enabled: read.ok ? read.value : input.enabled },
    };
  };
}

export function createGetEgressPromptEnabled(deps: {
  readonly store: EgressStore;
}): () => boolean {
  return () => {
    const read = deps.store.promptEnabled();
    return read.ok ? read.value : true;
  };
}
