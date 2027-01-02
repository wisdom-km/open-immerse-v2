import type { AssetId, BlockId, QaContext } from "@oi/contracts";

export type ChatCapabilities = Readonly<{
  acceptsImages: boolean;
  streaming: boolean;
  contextTokens: number;
}>;

export type QaRegionFact = Readonly<{
  assetId: AssetId;
  page: number;
  blockId: BlockId | null;
  caption: string;
  kind: "figure" | "table" | "formula";
}>;

export type QaContextFacts = Readonly<{
  text: string;
  captions: readonly string[];
  regions: readonly QaRegionFact[];
}>;

/**
 * AC-62：`acceptsImages` 未知或为否时按纯文本组装，不把图片放进上下文。
 * 图、表、未核验公式用题注与区域编号代替。
 */
export function selectQaContext(
  capabilities: ChatCapabilities,
  facts: QaContextFacts,
): QaContext {
  if (!capabilities.acceptsImages) {
    return {
      kind: "text",
      text: facts.text,
      captions: textOnlyCaptions(facts),
    };
  }
  return {
    kind: "text_and_crops",
    text: facts.text,
    captions: [...facts.captions],
    crops: facts.regions.map((region) => ({
      assetId: region.assetId,
      page: region.page,
      blockId: region.blockId,
    })),
  };
}

export function acceptsImagesFromVision(vision: boolean | undefined): boolean {
  return vision === true;
}

function textOnlyCaptions(facts: QaContextFacts): string[] {
  const fromRegions = facts.regions.map(
    (region) =>
      `${region.caption}（区域 ${region.blockId ?? String(region.page)}，图像未提供给模型）`,
  );
  return [...facts.captions, ...fromRegions];
}
