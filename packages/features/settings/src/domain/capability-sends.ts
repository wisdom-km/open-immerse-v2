import type { AiServiceCapability, EgressSendKind } from "@oi/contracts";

export type CapabilitySendProfile = Readonly<{
  id: AiServiceCapability;
  name: string;
  sends: readonly EgressSendKind[];
}>;

const PROFILES: Readonly<
  Partial<Record<AiServiceCapability, CapabilitySendProfile>>
> = {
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
};

export function capabilitySendProfile(
  capability: string,
): CapabilitySendProfile | undefined {
  if (capability === "multimodal" || capability === "translation") {
    return PROFILES[capability];
  }
  return undefined;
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
