import type { AppStorage } from "@oi/platform-node";
import type { TermEgressConsent } from "@oi/feature-term-extraction";
import { TERM_CAPABILITY } from "@oi/feature-term-extraction";

type EgressDecision = "allow" | "ask" | "refused";

type EgressCheck = {
  check(input: {
    readonly vendorId: string;
    readonly capability: string;
    readonly host: string;
  }): Promise<EgressDecision>;
};

const SENDS = ["text_layer_only"] as const;

export type TermEgressSession = {
  readonly check: EgressCheck;
  readonly consent: TermEgressConsent;
  readonly clearOnce: (vendorId: string) => void;
  readonly revokeVendor: (vendorId: string) => boolean;
};

export function createTermEgressSession(
  storage: AppStorage,
): TermEgressSession {
  const onceVendors = new Set<string>();
  return {
    check: {
      check(input) {
        return Promise.resolve(decide(storage, onceVendors, input));
      },
    },
    consent: {
      record(input) {
        if (input.decision === "cancel") {
          return Promise.resolve();
        }
        if (input.decision === "once") {
          onceVendors.add(input.vendorId);
          return Promise.resolve();
        }
        onceVendors.add(input.vendorId);
        writeGrant(storage, input.vendorId);
        return Promise.resolve();
      },
    },
    clearOnce(vendorId) {
      onceVendors.delete(vendorId);
    },
    revokeVendor(vendorId) {
      onceVendors.delete(vendorId);
      return revokeStored(storage, vendorId);
    },
  };
}

export function revokeTermVendorConsent(
  storage: AppStorage,
  vendorId: string,
): boolean {
  return revokeStored(storage, vendorId);
}

function decide(
  storage: AppStorage,
  onceVendors: ReadonlySet<string>,
  input: {
    readonly vendorId: string;
    readonly capability: string;
    readonly host: string;
  },
): EgressDecision {
  if (input.capability !== TERM_CAPABILITY) {
    return "ask";
  }
  if (onceVendors.has(input.vendorId) || hasAlways(storage, input.vendorId)) {
    return "allow";
  }
  const hostClass = classify(storage, input.host);
  if (hostClass !== "remote") {
    return "allow";
  }
  if (!promptEnabled(storage)) {
    return "allow";
  }
  const record = readRecord(storage, input.vendorId, input.host);
  if (record === undefined) {
    return "ask";
  }
  if (record.decision === "granted" && sameSends(record.sends)) {
    return "allow";
  }
  if (record.decision === "refused") {
    return "refused";
  }
  return "ask";
}

function classify(
  storage: AppStorage,
  host: string,
): "loopback" | "trusted" | "remote" {
  const normalized = host.trim().toLowerCase();
  if (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  ) {
    return "loopback";
  }
  if (trustedHosts(storage).some((item) => item === normalized)) {
    return "trusted";
  }
  return "remote";
}

function promptEnabled(storage: AppStorage): boolean {
  try {
    const row = storage.query(
      "SELECT enabled FROM set_egress_prompt WHERE id = 1",
    );
    if (row === undefined) {
      return true;
    }
    return row.enabled !== 0;
  } catch {
    return true;
  }
}

function trustedHosts(storage: AppStorage): readonly string[] {
  try {
    return storage
      .queryAll("SELECT host FROM set_egress_trusted_hosts")
      .map((row) =>
        typeof row.host === "string" ? row.host.trim().toLowerCase() : "",
      )
      .filter((host) => host.length > 0);
  } catch {
    return [];
  }
}

function readRecord(
  storage: AppStorage,
  vendorId: string,
  host: string,
):
  | {
      readonly decision: "granted" | "refused";
      readonly sends: readonly string[];
    }
  | undefined {
  try {
    const row = storage.query(
      "SELECT decision, sends FROM set_egress_consents WHERE vendor_id = ? AND capability = ? AND host = ?",
      [vendorId, TERM_CAPABILITY, host],
    );
    if (row === undefined) {
      return undefined;
    }
    const decision =
      row.decision === "granted" || row.decision === "refused"
        ? row.decision
        : undefined;
    if (decision === undefined) {
      return undefined;
    }
    return { decision, sends: parseSends(row.sends) };
  } catch {
    return undefined;
  }
}

function writeGrant(storage: AppStorage, vendorId: string): void {
  const host = termHost(storage);
  if (host === undefined) {
    return;
  }
  try {
    storage.execute(
      `INSERT INTO set_egress_consents (vendor_id, capability, decision, host, sends, answered_at)
       VALUES (?, ?, 'granted', ?, ?, ?)
       ON CONFLICT(vendor_id, capability, host) DO UPDATE SET
         decision = excluded.decision,
         sends = excluded.sends,
         answered_at = excluded.answered_at`,
      [
        vendorId,
        TERM_CAPABILITY,
        host,
        JSON.stringify([...SENDS]),
        new Date().toISOString(),
      ],
    );
  } catch {
    return;
  }
}

function termHost(storage: AppStorage): string | undefined {
  try {
    const row = storage.query(
      "SELECT allowed_hosts, base_url FROM set_providers WHERE purpose = ?",
      [TERM_CAPABILITY],
    );
    if (row === undefined) {
      return undefined;
    }
    const hosts = hostList(row.allowed_hosts);
    if (hosts !== undefined && hosts[0] !== undefined) {
      return hosts[0];
    }
    if (typeof row.base_url === "string") {
      return new URL(row.base_url).host;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function revokeStored(storage: AppStorage, vendorId: string): boolean {
  let changed = false;
  try {
    const always = storage.query(
      "SELECT vendor_id FROM tx_always_vendors WHERE vendor_id = ?",
      [vendorId],
    );
    if (always !== undefined) {
      storage.execute("DELETE FROM tx_always_vendors WHERE vendor_id = ?", [
        vendorId,
      ]);
      storage.execute(
        "UPDATE tx_documents SET consent = 'none' WHERE consent = 'always_vendor'",
      );
      changed = true;
    }
    storage.execute(
      "DELETE FROM set_egress_consents WHERE vendor_id = ? AND capability = ?",
      [vendorId, TERM_CAPABILITY],
    );
  } catch {
    return changed;
  }
  return changed;
}

function hasAlways(storage: AppStorage, vendorId: string): boolean {
  try {
    return (
      storage.query(
        "SELECT vendor_id FROM tx_always_vendors WHERE vendor_id = ?",
        [vendorId],
      ) !== undefined
    );
  } catch {
    return false;
  }
}

function parseSends(raw: unknown): readonly string[] {
  if (typeof raw !== "string") {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function sameSends(sends: readonly string[]): boolean {
  return sends.length === 1 && sends[0] === "text_layer_only";
}

function hostList(value: unknown): readonly string[] | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return undefined;
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return undefined;
  }
}
