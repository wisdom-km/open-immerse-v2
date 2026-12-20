import { expect, it } from "vitest";

import { jsonResponse, reservation, textRequest } from "./fixtures.js";
import { collectChunks, mockedContractTransport } from "./suite-harness.js";
import type { ChatContractTarget } from "./suite-target.js";

export function runChatSuite(target: ChatContractTarget): void {
  it(`AC-64 returns text and settles usage when ${target.name} chat succeeds`, async () => {
    const run = mockedContractTransport(target, () =>
      jsonResponse(200, target.successJson),
    );
    const chunks = await collectChunks(run.chat, textRequest());
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({
      ok: true,
      value: {
        done: true,
        usage: { requests: 1, pages: "unknown", tokens: target.successTokens },
      },
    });
    expect(run.budget.settled).toEqual([reservation().id]);
    expect(run.budget.settledUsage[0]?.tokens).toBe(target.successTokens);
    expect(run.mocked.calls).toHaveLength(1);
  });
}
