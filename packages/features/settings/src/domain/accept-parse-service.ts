import type { ParseMetadata } from "./parse-record.js";

export const PARSE_CREDENTIAL_SLOT = "parse";

export type ParseServiceDraft = {
  readonly vendorId: string;
  readonly format: string;
  readonly baseUrl: string;
  readonly modelId: string;
  readonly allowedHosts: readonly string[];
  readonly secret: string;
};

export function parseServiceDraftAccepted(draft: ParseServiceDraft): boolean {
  return (
    filled(draft.vendorId) &&
    filled(draft.format) &&
    filled(draft.baseUrl) &&
    filled(draft.modelId) &&
    filled(draft.secret) &&
    hostsOk(draft.allowedHosts)
  );
}

export function parseMetadataFromDraft(
  draft: ParseServiceDraft,
): ParseMetadata {
  return {
    vendorId: draft.vendorId,
    format: draft.format,
    baseUrl: draft.baseUrl,
    modelId: draft.modelId,
    allowedHosts: [...draft.allowedHosts],
    credentialSlot: PARSE_CREDENTIAL_SLOT,
  };
}

function filled(value: string): boolean {
  return value.length > 0;
}

function hostsOk(hosts: readonly string[]): boolean {
  return hosts.length > 0 && hosts.every(filled);
}
