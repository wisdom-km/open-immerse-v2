import type { Result } from "@oi/kernel";

import type { SaveParseFailure } from "../../domain/save-parse-failure.js";
import type { ParseSecretLookup } from "./parse-secret-lookup.js";

export type ParseSecretStore = ParseSecretLookup & {
  put(slot: string, secret: string): Result<undefined, SaveParseFailure>;
  revert(slot: string): void;
};
