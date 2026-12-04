import type { Result } from "@oi/kernel";

import {
  PARSE_CREDENTIAL_SLOT,
  parseMetadataFromDraft,
  parseServiceDraftAccepted,
  type ParseServiceDraft,
} from "../../domain/accept-parse-service.js";
import {
  saveParseFailure,
  type SaveParseFailure,
} from "../../domain/save-parse-failure.js";
import type { ParseSecretStore } from "../ports/parse-secret-store.js";
import type { ParseServiceStore } from "../ports/parse-service-store.js";

export type SaveParseServiceDeps = {
  readonly store: ParseServiceStore;
  readonly secrets: ParseSecretStore;
};

export type SaveParseService = (
  draft: ParseServiceDraft,
) => Result<{ readonly state: "configured" }, SaveParseFailure>;

export function createSaveParseService(
  deps: SaveParseServiceDeps,
): SaveParseService {
  return (draft) => saveParseService(deps, draft);
}

function saveParseService(
  deps: SaveParseServiceDeps,
  draft: ParseServiceDraft,
): Result<{ readonly state: "configured" }, SaveParseFailure> {
  if (!parseServiceDraftAccepted(draft)) {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  const put = deps.secrets.put(PARSE_CREDENTIAL_SLOT, draft.secret);
  if (!put.ok) {
    return put;
  }
  const written = deps.store.writeMetadata(parseMetadataFromDraft(draft));
  if (written.ok) {
    return { ok: true, value: { state: "configured" } };
  }
  deps.secrets.revert(PARSE_CREDENTIAL_SLOT);
  return { ok: false, error: saveParseFailure("save_failed") };
}
