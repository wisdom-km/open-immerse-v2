import type { MdCapabilities } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import { writeCapability } from "../../domain/write-capability.js";

export type GetCapabilities = () => Result<MdCapabilities, MdFileFailure>;

export function createGetCapabilities(): GetCapabilities {
  return () => ({ ok: true, value: writeCapability() });
}
