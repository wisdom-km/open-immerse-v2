import { expect, it } from "vitest";

import { jsonResponse, sseResponse, textRequest } from "./fixtures.js";
import { collectChunks, mockedContractTransport } from "./suite-harness.js";
import type { ChatContractTarget } from "./suite-target.js";

export function runStreamingSuite(target: ChatContractTarget): void {
  it(`AC-64 streams deltas and settles usage when ${target.name} streaming succeeds`, async () => {
    const run = mockedContractTransport(target, () =>
      sseResponse(target.streamSse),
    );
    const chunks = await collectChunks(run.chat, textRequest(true));
    expect(
      chunks
        .filter((chunk) => chunk.ok && chunk.value.textDelta !== "")
        .map((chunk) => (chunk.ok ? chunk.value.textDelta : "")),
    ).toEqual([...target.streamDeltas]);
    const last = chunks.at(-1);
    expect(last).toMatchObject({
      ok: true,
      value: { done: true, usage: { tokens: target.streamTokens } },
    });
    expect(run.budget.settledUsage[0]?.tokens).toBe(target.streamTokens);
  });

  it(`AC-64 returns one complete chunk when ${target.name} streaming is false`, async () => {
    const run = mockedContractTransport(
      target,
      () => jsonResponse(200, target.successJson),
      {
        ...target.record,
        capabilities: { ...target.record.capabilities, streaming: false },
      },
    );
    const chunks = await collectChunks(run.chat, textRequest(true));
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({
      ok: true,
      value: { done: true },
    });
  });
}
