import type { Result } from "@oi/kernel";

import type { ConsentRecord } from "../../domain/egress-consent.js";
import type { ParseRecordFailure } from "../../domain/parse-record-failure.js";
import type { SaveParseFailure } from "../../domain/save-parse-failure.js";

export type EgressStore = {
  promptEnabled(): Result<boolean, ParseRecordFailure>;
  setPromptEnabled(enabled: boolean): Result<undefined, SaveParseFailure>;
  listConsents(): Result<readonly ConsentRecord[], ParseRecordFailure>;
  writeConsents(
    records: readonly ConsentRecord[],
  ): Result<undefined, SaveParseFailure>;
  clearGrants(vendorId: string): Result<undefined, SaveParseFailure>;
  trustedHosts(): Result<readonly string[], ParseRecordFailure>;
};
