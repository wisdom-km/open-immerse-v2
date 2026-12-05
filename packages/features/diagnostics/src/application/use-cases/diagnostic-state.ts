import {
  LOG_DISPLAY_NAME,
  revealLabelFor,
  type RevealLabel,
} from "../../domain/redaction-rules.js";

export type DiagnosticState = {
  readonly debugEnabled: boolean;
  readonly logName: typeof LOG_DISPLAY_NAME;
  readonly revealLabel: RevealLabel;
};

export function createDiagnosticState(deps: {
  readonly enabled: () => boolean;
  readonly platform: string;
}): () => DiagnosticState {
  return () => ({
    debugEnabled: deps.enabled(),
    logName: LOG_DISPLAY_NAME,
    revealLabel: revealLabelFor(deps.platform),
  });
}
