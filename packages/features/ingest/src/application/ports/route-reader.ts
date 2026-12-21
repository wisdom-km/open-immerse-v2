import type { RouteConfig } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { IngestPortFailure } from "./ingest-port-failure.js";

export type RouteReader = {
  current(): Result<RouteConfig | null, IngestPortFailure>;
};
