import type { EgressCheckInput } from "@oi/contracts";

export type IngestEgressTargets = Readonly<{
  recognition: EgressCheckInput;
  translation: EgressCheckInput;
}>;
