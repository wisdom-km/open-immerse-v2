import type { RouteConfig } from "@oi/contracts";

import type { PageExtractMode, TextLayerKind } from "./ingest-steps.js";

export function layoutEnabled(route: RouteConfig): boolean {
  return route.layout !== null && route.layout.enabled;
}

export function recognitionHas(
  route: RouteConfig,
  source: RouteConfig["recognition"][number],
): boolean {
  return route.recognition.includes(source);
}

/**
 * 版面关掉且识别列表含整页来源时走整页识别。
 * 可信文字层仍要提取，供校正与正文采用，不在这里跳过整页。
 */
export function decidePageExtractMode(
  route: RouteConfig,
  textLayer: TextLayerKind,
): PageExtractMode {
  if (!layoutEnabled(route) && recognitionHas(route, "multimodal")) {
    return "whole_page";
  }
  if (textLayer === "trusted") {
    return "text_layer";
  }
  return recognitionHas(route, "multimodal") ? "whole_page" : "text_layer";
}

export function needsWholePageRecognition(
  route: RouteConfig,
  textLayer: TextLayerKind,
): boolean {
  return decidePageExtractMode(route, textLayer) === "whole_page";
}

export function viewStartsPipeline(
  view: "original" | "compare" | "translation",
): boolean {
  return view === "compare" || view === "translation";
}
