import type { AiServiceCapability, EgressSendKind } from "@oi/contracts";

import { asCapability } from "./provider-config-validate.js";

export type CapabilitySendProfile = Readonly<{
  id: AiServiceCapability;
  name: string;
  sends: readonly EgressSendKind[];
}>;

const PROFILES: Readonly<Record<AiServiceCapability, CapabilitySendProfile>> = {
  multimodal: {
    id: "multimodal",
    name: "多模态",
    sends: ["rendered_page_image"],
  },
  translation: {
    id: "translation",
    name: "翻译",
    sends: ["text_to_translate"],
  },
  "term-extraction": {
    id: "term-extraction",
    name: "术语抽取",
    sends: ["text_layer_only"],
  },
  qa: {
    id: "qa",
    name: "问答",
    sends: ["qa_context"],
  },
};

export function capabilitySendProfile(
  capability: string,
): CapabilitySendProfile | undefined {
  const parsed = asCapability(capability);
  return parsed === undefined ? undefined : PROFILES[parsed];
}

export function sendsForCapability(
  capability: string,
): readonly EgressSendKind[] {
  return capabilitySendProfile(capability)?.sends ?? [];
}

export function sameSends(
  left: readonly EgressSendKind[],
  right: readonly EgressSendKind[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const wanted = new Set(right);
  return left.every((item) => wanted.has(item));
}
