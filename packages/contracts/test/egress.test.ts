import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import {
  egressSendKindSchema,
  type EgressCheck,
  type EgressDecision,
  type EgressSendKind,
} from "../src/egress.js";

it("exhausts the egress decision", () => {
  expectTypeOf<
    Exclude<EgressDecision, "allow" | "ask" | "refused">
  >().toBeNever();
  expectTypeOf<EgressCheck["check"]>().returns.toEqualTypeOf<
    Promise<EgressDecision>
  >();
});

it("lists the five send kinds and no others", () => {
  expectTypeOf<
    Exclude<
      EgressSendKind,
      | "region_crop_and_candidates"
      | "rendered_page_image"
      | "text_to_translate"
      | "qa_context"
      | "text_layer_only"
    >
  >().toBeNever();
  expect(Value.Check(egressSendKindSchema, "rendered_page_image")).toBe(true);
  expect(Value.Check(egressSendKindSchema, "text_to_translate")).toBe(true);
  expect(Value.Check(egressSendKindSchema, "text_layer_only")).toBe(true);
  expect(Value.Check(egressSendKindSchema, "original_pdf")).toBe(false);
});
