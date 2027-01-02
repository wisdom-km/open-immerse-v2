import type { QaStreamSnapshot } from "@oi/contracts";

export interface QaEventPublisher {
  publish(snapshot: QaStreamSnapshot): void;
}
