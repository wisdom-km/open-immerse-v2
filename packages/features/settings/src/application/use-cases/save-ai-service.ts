import type { AiServiceBinding } from "@oi/contracts";
import type { Result } from "@oi/kernel";

import { bindingFromMetadata } from "../../domain/ai-service-record.js";
import {
  acceptAiServiceDraft,
  type AiServiceDraft,
} from "../../domain/provider-config-validate.js";
import {
  saveParseFailure,
  type SaveParseFailure,
} from "../../domain/save-parse-failure.js";
import type { AiServiceStore } from "../ports/ai-service-store.js";
import type { ParseSecretStore } from "../ports/parse-secret-store.js";

export type SaveAiService = (
  draft: AiServiceDraft,
) => Result<AiServiceBinding, SaveParseFailure>;

export function createSaveAiService(deps: {
  readonly store: AiServiceStore;
  readonly secrets: ParseSecretStore;
}): SaveAiService {
  return (draft) => saveAiService(deps, draft);
}

function saveAiService(
  deps: {
    readonly store: AiServiceStore;
    readonly secrets: ParseSecretStore;
  },
  draft: AiServiceDraft,
): Result<AiServiceBinding, SaveParseFailure> {
  const accepted = acceptAiServiceDraft(draft);
  if (accepted === undefined) {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  const put = deps.secrets.put(accepted.credentialSlot, accepted.secret);
  if (!put.ok) {
    return put;
  }
  const metadata = {
    capability: accepted.capability,
    vendorId: accepted.vendorId,
    format: accepted.format,
    baseUrl: accepted.baseUrl,
    modelId: accepted.modelId,
    allowedHosts: accepted.allowedHosts,
    credentialSlot: accepted.credentialSlot,
  };
  const written = deps.store.writeMetadata(metadata);
  if (!written.ok) {
    deps.secrets.revert(accepted.credentialSlot);
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  return { ok: true, value: bindingFromMetadata(metadata) };
}
