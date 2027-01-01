import type { AppStorage } from "@oi/platform-node";

import type { EgressStore } from "../application/ports/egress-store.js";
import {
  EGRESS_PROMPT_DEFAULT,
  type ConsentDecision,
  type ConsentRecord,
  type EgressSendKind,
} from "../domain/egress-consent.js";
import { parseRecordFailure } from "../domain/parse-record-failure.js";
import { saveParseFailure } from "../domain/save-parse-failure.js";

const SELECT_PROMPT = "SELECT enabled FROM set_egress_prompt WHERE id = 1";
const UPSERT_PROMPT =
  "INSERT INTO set_egress_prompt (id, enabled) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET enabled = excluded.enabled";
const SELECT_CONSENTS =
  "SELECT vendor_id, capability, decision, host, sends, answered_at FROM set_egress_consents";
const UPSERT_CONSENT =
  "INSERT INTO set_egress_consents (vendor_id, capability, decision, host, sends, answered_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(vendor_id, capability, host) DO UPDATE SET decision = excluded.decision, sends = excluded.sends, answered_at = excluded.answered_at";
const DELETE_GRANTS =
  "DELETE FROM set_egress_consents WHERE vendor_id = ? AND decision = 'granted'";
const SELECT_TRUSTED = "SELECT host FROM set_egress_trusted_hosts";

export function createSqliteEgressStore(storage: AppStorage): EgressStore {
  return {
    promptEnabled: () => readPrompt(storage),
    setPromptEnabled: (enabled) => writePrompt(storage, enabled),
    listConsents: () => readConsents(storage),
    writeConsents: (records) => writeConsents(storage, records),
    clearGrants: (vendorId) => clearGrants(storage, vendorId),
    trustedHosts: () => readTrusted(storage),
  };
}

function readPrompt(
  storage: AppStorage,
): ReturnType<EgressStore["promptEnabled"]> {
  try {
    const row = storage.query(SELECT_PROMPT);
    if (row === undefined) {
      return { ok: true, value: EGRESS_PROMPT_DEFAULT };
    }
    if (row.enabled === 1) {
      return { ok: true, value: true };
    }
    if (row.enabled === 0) {
      return { ok: true, value: false };
    }
    return { ok: false, error: parseRecordFailure("storage_corrupt") };
  } catch {
    return { ok: false, error: parseRecordFailure("storage_corrupt") };
  }
}

function writePrompt(
  storage: AppStorage,
  enabled: boolean,
): ReturnType<EgressStore["setPromptEnabled"]> {
  try {
    storage.execute(UPSERT_PROMPT, [enabled ? 1 : 0]);
  } catch {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  return { ok: true, value: undefined };
}

function readConsents(
  storage: AppStorage,
): ReturnType<EgressStore["listConsents"]> {
  try {
    const rows = storage.queryAll(SELECT_CONSENTS);
    const parsed: ConsentRecord[] = [];
    for (const row of rows) {
      const item = parseConsent(row);
      if (item === undefined) {
        return { ok: false, error: parseRecordFailure("storage_corrupt") };
      }
      parsed.push(item);
    }
    return { ok: true, value: parsed };
  } catch {
    return { ok: false, error: parseRecordFailure("storage_corrupt") };
  }
}

function writeConsents(
  storage: AppStorage,
  records: readonly ConsentRecord[],
): ReturnType<EgressStore["writeConsents"]> {
  try {
    storage.transaction(() => {
      for (const record of records) {
        storage.execute(UPSERT_CONSENT, [
          record.vendorId,
          record.capability,
          record.decision,
          record.host,
          JSON.stringify([...record.sends]),
          record.answeredAt,
        ]);
      }
    });
  } catch {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  return { ok: true, value: undefined };
}

function clearGrants(
  storage: AppStorage,
  vendorId: string,
): ReturnType<EgressStore["clearGrants"]> {
  try {
    storage.execute(DELETE_GRANTS, [vendorId]);
  } catch {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  return { ok: true, value: undefined };
}

function readTrusted(
  storage: AppStorage,
): ReturnType<EgressStore["trustedHosts"]> {
  try {
    const rows = storage.queryAll(SELECT_TRUSTED);
    const hosts: string[] = [];
    for (const row of rows) {
      if (typeof row.host !== "string" || row.host.length === 0) {
        return { ok: false, error: parseRecordFailure("storage_corrupt") };
      }
      hosts.push(row.host);
    }
    return { ok: true, value: hosts };
  } catch {
    return { ok: false, error: parseRecordFailure("storage_corrupt") };
  }
}

function parseConsent(row: Record<string, unknown>): ConsentRecord | undefined {
  const vendorId = text(row.vendor_id);
  const capability = text(row.capability);
  const decision = asDecision(row.decision);
  const host = text(row.host);
  const sends = parseSends(row.sends);
  const answeredAt = text(row.answered_at);
  if (
    vendorId === undefined ||
    capability === undefined ||
    decision === undefined ||
    host === undefined ||
    sends === undefined ||
    answeredAt === undefined
  ) {
    return undefined;
  }
  return { vendorId, capability, decision, host, sends, answeredAt };
}

function asDecision(value: unknown): ConsentDecision | undefined {
  if (value === "granted" || value === "refused") {
    return value;
  }
  return undefined;
}

function parseSends(value: unknown): readonly EgressSendKind[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    return sendList(JSON.parse(value));
  } catch {
    return undefined;
  }
}

function sendList(value: unknown): readonly EgressSendKind[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const list: EgressSendKind[] = [];
  for (const item of value) {
    const send = asSend(item);
    if (send === undefined) {
      return undefined;
    }
    list.push(send);
  }
  return list;
}

function asSend(value: unknown): EgressSendKind | undefined {
  if (
    value === "region_crop_and_candidates" ||
    value === "rendered_page_image" ||
    value === "text_to_translate" ||
    value === "qa_context" ||
    value === "text_layer_only"
  ) {
    return value;
  }
  return undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
