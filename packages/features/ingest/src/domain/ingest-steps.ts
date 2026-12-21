import type { EgressDecision, RouteConfig } from "@oi/contracts";

export type TextLayerKind = "trusted" | "untrusted" | "none";

export type IngestView = "original" | "compare" | "translation";

export type PageExtractMode = "text_layer" | "whole_page";

export type IngestStopReason =
  | "not_started"
  | "route_missing"
  | "cancelled"
  | "consent_required"
  | "egress_refused"
  | "budget_exhausted";

export type IngestStepKind =
  | "extract_page"
  | "recognize_whole_page"
  | "adopt_text_layer"
  | "adopt_page"
  | "translate_page"
  | "skip_page"
  | "fail_page"
  | "stop";

export type PageWorkFacts = Readonly<{
  page: number;
  extracted: boolean;
  textLayer: TextLayerKind | null;
  recognized: boolean;
  adopted: boolean;
  translationComplete: boolean;
  recognitionFailed: boolean;
  recognitionRetryable: boolean;
  translationFailed: boolean;
  translationRetryable: boolean;
}>;

export type PipelineFacts = Readonly<{
  route: RouteConfig | null;
  view: IngestView;
  pipelineStarted: boolean;
  cancelled: boolean;
  budgetExhausted: boolean;
  recognitionEgress: EgressDecision | null;
  translationEgress: EgressDecision | null;
  page: PageWorkFacts;
}>;

export type NextIngestStep =
  | Readonly<{ kind: "extract_page" }>
  | Readonly<{ kind: "recognize_whole_page" }>
  | Readonly<{ kind: "adopt_text_layer" }>
  | Readonly<{ kind: "adopt_page" }>
  | Readonly<{ kind: "translate_page" }>
  | Readonly<{ kind: "skip_page" }>
  | Readonly<{ kind: "fail_page"; retryable: boolean }>
  | Readonly<{ kind: "stop"; reason: IngestStopReason }>;
