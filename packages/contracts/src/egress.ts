import { Type, type Static } from "@sinclair/typebox";

const closed = { additionalProperties: false } as const;

export type EgressDecision = "allow" | "ask" | "refused";
// Decision order, first match wins (ARCHITECTURE §7.0):
// 1. allow: loopback or a host the user marked trusted on this machine.
// 2. allow: the prompt switch is off.
// 3. allow: the switch is on and this capability was granted.
// 4. refused: the switch is on and this capability was refused.
// 5. ask: the switch is on and this capability has no answer.

export const egressDecisionSchema = Type.Union([
  Type.Literal("allow"),
  Type.Literal("ask"),
  Type.Literal("refused"),
]);

export type EgressCheckInput = Readonly<{
  vendorId: string;
  capability: string;
  host: string;
}>;

export const egressCheckInputSchema = Type.Object(
  {
    vendorId: Type.String(),
    capability: Type.String(),
    host: Type.String(),
  },
  closed,
);

export interface EgressCheck {
  check(input: EgressCheckInput): Promise<EgressDecision>;
}

export type EgressSendKind =
  | "region_crop_and_candidates"
  | "rendered_page_image"
  | "text_to_translate"
  | "qa_context"
  | "text_layer_only";

export const egressSendKindSchema = Type.Union([
  Type.Literal("region_crop_and_candidates"),
  Type.Literal("rendered_page_image"),
  Type.Literal("text_to_translate"),
  Type.Literal("qa_context"),
  Type.Literal("text_layer_only"),
]);

export type EgressConsentCapability = Readonly<{
  id: string;
  name: string;
  sends: readonly EgressSendKind[];
}>;

export const egressConsentCapabilitySchema = Type.Object(
  {
    id: Type.String(),
    name: Type.String(),
    sends: Type.Array(egressSendKindSchema),
  },
  closed,
);

export type EgressConsentRequired = Readonly<{
  requestId: string;
  vendorId: string;
  providerName: string;
  capabilities: readonly EgressConsentCapability[];
  isAddition: boolean;
}>;

export const egressConsentRequiredSchema = Type.Object(
  {
    requestId: Type.String(),
    vendorId: Type.String(),
    providerName: Type.String(),
    capabilities: Type.Array(egressConsentCapabilitySchema),
    isAddition: Type.Boolean(),
  },
  closed,
);

export type EgressConsentBadge = "granted" | "prompt_disabled" | "refused";

export const egressConsentBadgeSchema = Type.Union([
  Type.Literal("granted"),
  Type.Literal("prompt_disabled"),
  Type.Literal("refused"),
]);

export type EgressDestination = Readonly<{
  vendorId: string;
  providerName: string;
  capabilities: readonly Readonly<{
    id: string;
    name: string;
    sends: readonly EgressSendKind[];
    status: EgressConsentBadge;
  }>[];
}>;

export const egressDestinationSchema = Type.Object(
  {
    vendorId: Type.String(),
    providerName: Type.String(),
    capabilities: Type.Array(
      Type.Object(
        {
          id: Type.String(),
          name: Type.String(),
          sends: Type.Array(egressSendKindSchema),
          status: egressConsentBadgeSchema,
        },
        closed,
      ),
    ),
  },
  closed,
);

export type AnswerEgressConsentInput = Readonly<{
  requestId: string;
  granted: boolean | null;
}>;

export type AnswerEgressConsentError = Readonly<{ code: "unknown_request" }>;

export type WithdrawEgressConsentInput = Readonly<{ vendorId: string }>;

export type WithdrawEgressConsentError = Readonly<{
  code: "consent_not_granted";
}>;

export type SetEgressPromptEnabledInput = Readonly<{ enabled: boolean }>;

export type EgressDecisionSchema = Static<typeof egressDecisionSchema>;
