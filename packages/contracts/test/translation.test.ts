import { Value } from "@sinclair/typebox/value";
import { expect, expectTypeOf, it } from "vitest";

import type { AssetId } from "../src/ids.js";
import type { MdFormulaCrop } from "../src/markdown.js";
import {
  storedTranslationBlockSchema,
  translationBlockViewSchema,
  translationFailureKindSchema,
  type FormulaCropRef,
  type StoredTranslationBlock,
  type TranslationBlockChanged,
} from "../src/translation.js";

it("stores unverified formulas in crops and keeps markdown a string", () => {
  expectTypeOf<StoredTranslationBlock["markdown"]>().toEqualTypeOf<
    string | null
  >();
  expectTypeOf<StoredTranslationBlock["crops"]>().toEqualTypeOf<
    readonly FormulaCropRef[]
  >();
  expectTypeOf<FormulaCropRef["kind"]>().toEqualTypeOf<"crop" | "page_link">();
  type Crop = Extract<FormulaCropRef, { kind: "crop" }>;
  expectTypeOf<Crop["assetId"]>().toEqualTypeOf<AssetId>();
});

it("rejects a crop ref that has no assetId", () => {
  // @ts-expect-error crop requires assetId
  const crop: FormulaCropRef = {
    fragmentId: "f",
    at: 0,
    display: "inline",
    kind: "crop",
  };
  expectTypeOf(crop).toExtend<FormulaCropRef>();
});

it("publishes block changes without the stored markdown body", () => {
  expectTypeOf<TranslationBlockChanged["status"]>().toEqualTypeOf<
    StoredTranslationBlock["status"]
  >();
  expectTypeOf<TranslationBlockChanged["failureKind"]>().toEqualTypeOf<
    StoredTranslationBlock["failureKind"]
  >();
  type HasMarkdown = "markdown" extends keyof TranslationBlockChanged
    ? true
    : false;
  expectTypeOf<HasMarkdown>().toEqualTypeOf<false>();
});

it("keeps a stored crop ref distinct from the document crop node", () => {
  expectTypeOf<FormulaCropRef>().not.toEqualTypeOf<MdFormulaCrop>();
});

it("keeps failureKind to the three translation causes and null", () => {
  expectTypeOf<StoredTranslationBlock["failureKind"]>().toEqualTypeOf<
    "check_failed" | "network" | "model_error" | null
  >();
  expect(Value.Check(translationFailureKindSchema, "budget_exhausted")).toBe(
    false,
  );
  expect(Value.Check(translationFailureKindSchema, "network")).toBe(true);
  expect(
    Value.Check(storedTranslationBlockSchema, {
      documentId: "doc",
      revisionId: "rev",
      sourceBlockId: "b1",
      blockKind: "paragraph",
      version: 1,
      status: "failed",
      failureKind: "budget_exhausted",
      markdown: null,
      crops: [],
      formatVersion: "oi-md/1",
      model: { providerId: "p", modelId: "m" },
      targetLang: "zh-CN",
      cacheKey: "k",
      formulaDigest: "d",
      check: { result: "not_run", codes: [] },
      updatedAt: "2026-12-20T00:00:00Z",
    }),
  ).toBe(false);
});

it("accepts a pending block view and rejects budget_exhausted on latest.failureKind", () => {
  const latest = {
    documentId: "doc",
    revisionId: "rev",
    sourceBlockId: "b1",
    blockKind: "paragraph",
    version: 1,
    status: "failed",
    failureKind: "network",
    markdown: null,
    crops: [],
    formatVersion: "oi-md/1",
    model: { providerId: "p", modelId: "m" },
    targetLang: "zh-CN",
    cacheKey: "k",
    formulaDigest: "d",
    check: { result: "not_run", codes: [] },
    updatedAt: "2026-12-20T00:00:00Z",
  };
  expect(
    Value.Check(translationBlockViewSchema, {
      display: "never_succeeded",
      shown: null,
      latest,
      doc: null,
      formulaMarks: [],
    }),
  ).toBe(true);
  expect(
    Value.Check(translationBlockViewSchema, {
      display: "never_succeeded",
      shown: null,
      latest: { ...latest, failureKind: "budget_exhausted" },
      doc: null,
      formulaMarks: [],
    }),
  ).toBe(false);
});
