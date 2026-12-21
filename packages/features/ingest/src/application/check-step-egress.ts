import type { EgressDecision } from "@oi/contracts";

import type { NextIngestStep } from "../domain/ingest-steps.js";
import type { PipelineDeps } from "./pipeline-deps.js";

export async function egressForStep(
  deps: PipelineDeps,
  step: NextIngestStep,
): Promise<{
  readonly recognition: EgressDecision | null;
  readonly translation: EgressDecision | null;
}> {
  if (step.kind === "recognize_whole_page") {
    return {
      recognition: await deps.egress.check(deps.egressTargets.recognition),
      translation: null,
    };
  }
  if (step.kind === "translate_page") {
    return {
      recognition: null,
      translation: await deps.egress.check(deps.egressTargets.translation),
    };
  }
  return { recognition: null, translation: null };
}

export function stepNeedsEgress(step: NextIngestStep): boolean {
  return step.kind === "recognize_whole_page" || step.kind === "translate_page";
}
