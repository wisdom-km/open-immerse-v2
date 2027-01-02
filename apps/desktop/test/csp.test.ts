import { expect, it } from "vitest";

import { CONTENT_SECURITY_POLICY } from "../src/main/security/csp.js";

const draft =
  "default-src 'none'; script-src 'self'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'; img-src 'self' oi-asset:; font-src 'self'; connect-src 'self' oi-asset:; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

it("matches the architecture draft without unsafe sources", () => {
  expect(CONTENT_SECURITY_POLICY).toBe(draft);
  expect(CONTENT_SECURITY_POLICY.includes("unsafe-eval")).toBe(false);
  expect(CONTENT_SECURITY_POLICY.includes("script-src 'self'")).toBe(true);
  expect(CONTENT_SECURITY_POLICY.includes("style-src 'self'")).toBe(true);
  expect(CONTENT_SECURITY_POLICY.includes("style-src 'unsafe-inline'")).toBe(
    false,
  );
});

it("loads feature stylesheets from self and keeps inline positioning attributes allowed", () => {
  expect(CONTENT_SECURITY_POLICY.includes("style-src-elem 'self'")).toBe(true);
  expect(
    CONTENT_SECURITY_POLICY.includes("style-src-attr 'unsafe-inline'"),
  ).toBe(true);
});
