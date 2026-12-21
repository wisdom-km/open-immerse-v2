import { multimodalOnlyRouteConfig, type RouteConfig } from "@oi/contracts";

import type { RouteReader } from "../application/ports/route-reader.js";

export function createFakeRouteReader(
  route: RouteConfig | null = multimodalOnlyRouteConfig,
): RouteReader {
  return {
    current() {
      return { ok: true, value: route };
    },
  };
}
