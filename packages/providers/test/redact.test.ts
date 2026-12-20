import { expect, it } from "vitest";

import { redactRemote, secretsFromHeaders } from "../src/redact.js";

it("treats custom auth header values as secrets", () => {
  const secrets = secretsFromHeaders({
    "content-type": "application/json",
    "anthropic-version": "2026-10-21",
    "x-custom-auth": "oitest_customheader",
  });
  expect(secrets).toContain("oitest_customheader");
  expect(secrets).not.toContain("application/json");
  expect(secrets).not.toContain("2026-10-21");
  expect(redactRemote("echo oitest_customheader", secrets)).toBe(
    "echo [redacted]",
  );
});
