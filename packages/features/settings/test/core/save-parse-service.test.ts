import { expect, it } from "vitest";

import {
  createGetParseServiceStatus,
  createSaveParseService,
} from "../../src/index.js";
import {
  PARSE_CREDENTIAL_SLOT,
  type ParseServiceDraft,
} from "../../src/pure.js";
import {
  createMemoryParseServiceStore,
  createMemorySecretStore,
} from "../../src/testing/memory-parse-service.js";

const SECRET = "oitest_parse_service_key";

const draft: ParseServiceDraft = {
  vendorId: "vendor",
  format: "openai",
  baseUrl: "https://example.test",
  modelId: "model",
  allowedHosts: ["example.test"],
  secret: SECRET,
};

it("stores the key and returns only configured", () => {
  const store = createMemoryParseServiceStore();
  const secrets = createMemorySecretStore();
  const save = createSaveParseService({ store, secrets });
  expect(save(draft)).toEqual({ ok: true, value: { state: "configured" } });
  expect(store.row()).toEqual({
    vendorId: "vendor",
    format: "openai",
    baseUrl: "https://example.test",
    modelId: "model",
    allowedHosts: ["example.test"],
    credentialSlot: PARSE_CREDENTIAL_SLOT,
  });
  expect(JSON.stringify(store.row())).not.toContain(SECRET);
  expect(secrets.plain(PARSE_CREDENTIAL_SLOT)).toBe(SECRET);
  expect(createGetParseServiceStatus({ store, secrets })({})).toEqual({
    ok: true,
    value: { state: "configured" },
  });
});

it("does not write metadata when the key cannot be stored", () => {
  const store = createMemoryParseServiceStore();
  const secrets = createMemorySecretStore();
  secrets.failNextPut("secret_unavailable");
  const save = createSaveParseService({ store, secrets });
  expect(save(draft)).toEqual({
    ok: false,
    error: { code: "secret_unavailable" },
  });
  expect(store.row()).toBeNull();
  expect(secrets.plain(PARSE_CREDENTIAL_SLOT)).toBeUndefined();
});

it("rolls the key back when the metadata write fails", () => {
  const store = createMemoryParseServiceStore();
  const secrets = createMemorySecretStore();
  store.failNextWrite();
  const save = createSaveParseService({ store, secrets });
  expect(save(draft)).toEqual({
    ok: false,
    error: { code: "save_failed" },
  });
  expect(store.row()).toBeNull();
  expect(secrets.lookup(PARSE_CREDENTIAL_SLOT)).toBe("unavailable");
});

it("rejects an empty key or an empty host list without storing either", () => {
  const store = createMemoryParseServiceStore();
  const secrets = createMemorySecretStore();
  const save = createSaveParseService({ store, secrets });
  expect(save({ ...draft, secret: "" })).toEqual({
    ok: false,
    error: { code: "save_failed" },
  });
  expect(save({ ...draft, allowedHosts: [] })).toEqual({
    ok: false,
    error: { code: "save_failed" },
  });
  expect(store.row()).toBeNull();
  expect(secrets.plain(PARSE_CREDENTIAL_SLOT)).toBeUndefined();
});
