import type { Result } from "@oi/kernel";

import type { ParseSecretStore } from "../application/ports/parse-secret-store.js";
import type { ParseServiceStore } from "../application/ports/parse-service-store.js";
import type { ParseMetadata } from "../domain/parse-record.js";
import {
  saveParseFailure,
  type SaveParseFailure,
} from "../domain/save-parse-failure.js";

export function createMemoryParseServiceStore(
  initial: ParseMetadata | null = null,
): ParseServiceStore & {
  readonly row: () => ParseMetadata | null;
  failNextWrite(): void;
} {
  let row = initial;
  let failWrite = false;
  return {
    readMetadata() {
      return { ok: true, value: row };
    },
    writeMetadata(metadata) {
      if (failWrite) {
        failWrite = false;
        return { ok: false, error: saveParseFailure("save_failed") };
      }
      row = metadata;
      return { ok: true, value: undefined };
    },
    row() {
      return row;
    },
    failNextWrite() {
      failWrite = true;
    },
  };
}

export function createMemorySecretStore(): ParseSecretStore & {
  readonly plain: (slot: string) => string | undefined;
  failNextPut(code: SaveParseFailure["code"]): void;
} {
  const slots = new Map<string, string>();
  const previous = new Map<string, string | undefined>();
  let armed = false;
  let failure: SaveParseFailure["code"] | undefined;
  return {
    lookup(slot) {
      const value = slots.get(slot);
      return value !== undefined && value.length > 0 ? "usable" : "unavailable";
    },
    put(slot, secret) {
      const rejected = reject(secret, failure);
      failure = undefined;
      if (rejected !== undefined) {
        return rejected;
      }
      previous.set(slot, slots.get(slot));
      armed = true;
      slots.set(slot, secret);
      return { ok: true, value: undefined };
    },
    revert(slot) {
      if (!armed) {
        return;
      }
      const prior = previous.get(slot);
      if (prior === undefined) {
        slots.delete(slot);
      } else {
        slots.set(slot, prior);
      }
      armed = false;
    },
    plain(slot) {
      return slots.get(slot);
    },
    failNextPut(code) {
      failure = code;
    },
  };
}

function reject(
  secret: string,
  failure: SaveParseFailure["code"] | undefined,
): Result<undefined, SaveParseFailure> | undefined {
  if (secret.length === 0 || failure === "save_failed") {
    return { ok: false, error: saveParseFailure("save_failed") };
  }
  if (failure === "secret_unavailable") {
    return { ok: false, error: saveParseFailure("secret_unavailable") };
  }
  return undefined;
}
