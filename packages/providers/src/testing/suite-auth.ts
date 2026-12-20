import { expect, it } from "vitest";

import { TEST_KEY, jsonResponse, textRequest } from "./fixtures.js";
import { collectChunks, mockedContractTransport } from "./suite-harness.js";
import type { ChatContractTarget } from "./suite-target.js";

export function runAuthSuite(target: ChatContractTarget): void {
  it(`AC-64 puts the ${target.name} key only in request headers`, async () => {
    const run = mockedContractTransport(target, () =>
      jsonResponse(200, target.successJson),
    );
    await collectChunks(run.chat, textRequest());
    const call = run.mocked.calls[0];
    expect(call).toBeDefined();
    expect(call?.url).not.toContain(TEST_KEY);
    expect(call?.url).not.toContain("key=");
    for (const [name, value] of Object.entries(target.authHeaders)) {
      expect(call?.headers[name]).toBe(value);
    }
  });

  it(`AC-64 maps ${target.name} HTTP 401 to auth`, async () => {
    const run = mockedContractTransport(target, () =>
      jsonResponse(401, { error: { message: "denied" } }),
    );
    const chunks = await collectChunks(run.chat, textRequest());
    expect(chunks[0]).toMatchObject({
      ok: false,
      error: { kind: "auth", httpStatus: 401 },
    });
  });
}
