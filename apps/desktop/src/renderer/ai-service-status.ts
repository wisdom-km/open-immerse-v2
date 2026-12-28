import type { AiServiceStatus } from "./settings-oi.js";

export function bothAiCapabilitiesConfigured(status: AiServiceStatus): boolean {
  return (
    status.multimodal === "configured" && status.translation === "configured"
  );
}
