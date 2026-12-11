import { expectTypeOf, it } from "vitest";

import type { AssetId } from "../src/ids.js";
import type { MdFormulaCrop, MdImageRef } from "../src/markdown.js";

type CropArm = Extract<MdFormulaCrop, { assetId: AssetId }>;
type PageLinkArm = Extract<MdFormulaCrop, { kind: "page_link" }>;

it("types a crop node with an asset and no page-link kind", () => {
  expectTypeOf<CropArm["type"]>().toEqualTypeOf<"formula_crop">();
  expectTypeOf<CropArm["display"]>().toEqualTypeOf<"inline" | "block">();
  expectTypeOf<CropArm["assetId"]>().toEqualTypeOf<AssetId>();
  type CropHasKind = "kind" extends keyof CropArm ? true : false;
  expectTypeOf<CropHasKind>().toEqualTypeOf<false>();
});

it("AC-35 types an image ref assetId as AssetId or null and has no reason", () => {
  expectTypeOf<MdImageRef["assetId"]>().toEqualTypeOf<AssetId | null>();
  expectTypeOf<MdImageRef["alt"]>().toEqualTypeOf<string>();
  expectTypeOf<MdImageRef["destination"]>().toEqualTypeOf<string>();
  type HasReason = "reason" extends keyof MdImageRef ? true : false;
  expectTypeOf<HasReason>().toEqualTypeOf<false>();
});

it("types a page-link node with a page and no asset", () => {
  expectTypeOf<PageLinkArm["kind"]>().toEqualTypeOf<"page_link">();
  expectTypeOf<PageLinkArm["page"]>().toEqualTypeOf<number>();
  type PageHasAsset = "assetId" extends keyof PageLinkArm ? true : false;
  expectTypeOf<PageHasAsset>().toEqualTypeOf<false>();
});
