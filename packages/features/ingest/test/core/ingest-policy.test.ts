import { multimodalOnlyRouteConfig, type RouteConfig } from "@oi/contracts";
import { describe, expect, it } from "vitest";

import {
  decideNextIngestStep,
  decidePageExtractMode,
  type PageWorkFacts,
  type PipelineFacts,
} from "../../src/pure.js";

const emptyPage: PageWorkFacts = {
  page: 1,
  extracted: false,
  textLayer: null,
  recognized: false,
  adopted: false,
  translationComplete: false,
  recognitionFailed: false,
  recognitionRetryable: false,
  translationFailed: false,
  translationRetryable: false,
};

function facts(overrides: Partial<PipelineFacts> = {}): PipelineFacts {
  return {
    route: multimodalOnlyRouteConfig,
    view: "compare",
    pipelineStarted: true,
    cancelled: false,
    budgetExhausted: false,
    recognitionEgress: "allow",
    translationEgress: "allow",
    page: emptyPage,
    ...overrides,
  };
}

describe("ingest policy", () => {
  it("AC-92 selects whole-page recognition when layout is off", () => {
    expect(decidePageExtractMode(multimodalOnlyRouteConfig, "trusted")).toBe(
      "whole_page",
    );
    expect(decidePageExtractMode(multimodalOnlyRouteConfig, "none")).toBe(
      "whole_page",
    );
  });

  it("uses the text layer when layout is on and the page is trusted", () => {
    const route: RouteConfig = {
      ...multimodalOnlyRouteConfig,
      presetId: "multimodal-layout",
      layout: { enabled: true, deployment: "local" },
    };
    expect(decidePageExtractMode(route, "trusted")).toBe("text_layer");
    expect(decidePageExtractMode(route, "untrusted")).toBe("whole_page");
  });

  it("stops when the original view has not started the pipeline", () => {
    expect(
      decideNextIngestStep(facts({ view: "original", pipelineStarted: false })),
    ).toEqual({ kind: "stop", reason: "not_started" });
  });

  it("stops when the route is missing", () => {
    expect(decideNextIngestStep(facts({ route: null }))).toEqual({
      kind: "stop",
      reason: "route_missing",
    });
  });

  it("extracts before recognition when the page has no extract", () => {
    expect(decideNextIngestStep(facts())).toEqual({ kind: "extract_page" });
  });

  it("recognizes after extract when whole-page mode is required", () => {
    expect(
      decideNextIngestStep(
        facts({
          page: { ...emptyPage, extracted: true, textLayer: "trusted" },
        }),
      ),
    ).toEqual({ kind: "recognize_whole_page" });
  });

  it("AC-61 stops recognition when egress asks or refuses", () => {
    const extracted = {
      ...emptyPage,
      extracted: true,
      textLayer: "trusted" as const,
    };
    expect(
      decideNextIngestStep(
        facts({ page: extracted, recognitionEgress: "ask" }),
      ),
    ).toEqual({ kind: "stop", reason: "consent_required" });
    expect(
      decideNextIngestStep(
        facts({ page: extracted, recognitionEgress: "refused" }),
      ),
    ).toEqual({ kind: "stop", reason: "egress_refused" });
  });

  it("translates after the page is adopted", () => {
    expect(
      decideNextIngestStep(
        facts({
          page: {
            ...emptyPage,
            extracted: true,
            textLayer: "trusted",
            recognized: true,
            adopted: true,
          },
        }),
      ),
    ).toEqual({ kind: "translate_page" });
  });

  it("AC-02 skips a page that is already adopted and translated", () => {
    expect(
      decideNextIngestStep(
        facts({
          page: {
            ...emptyPage,
            extracted: true,
            textLayer: "trusted",
            recognized: true,
            adopted: true,
            translationComplete: true,
          },
        }),
      ),
    ).toEqual({ kind: "skip_page" });
  });

  it("retries a retryable recognition failure and isolates a permanent one", () => {
    expect(
      decideNextIngestStep(
        facts({
          page: {
            ...emptyPage,
            extracted: true,
            textLayer: "none",
            recognitionFailed: true,
            recognitionRetryable: true,
          },
        }),
      ),
    ).toEqual({ kind: "recognize_whole_page" });
    expect(
      decideNextIngestStep(
        facts({
          page: {
            ...emptyPage,
            extracted: true,
            textLayer: "none",
            recognitionFailed: true,
            recognitionRetryable: false,
          },
        }),
      ),
    ).toEqual({ kind: "fail_page", retryable: false });
  });

  it("stops when cancelled or budget is exhausted", () => {
    expect(decideNextIngestStep(facts({ cancelled: true }))).toEqual({
      kind: "stop",
      reason: "cancelled",
    });
    expect(decideNextIngestStep(facts({ budgetExhausted: true }))).toEqual({
      kind: "stop",
      reason: "budget_exhausted",
    });
  });
});
