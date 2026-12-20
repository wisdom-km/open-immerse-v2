import { expect, it } from "vitest";

import { createChatTransport } from "../index.js";
import {
  denyEgress,
  headerAuthorizer,
  jsonResponse,
  memoryBudget,
  memoryImages,
  mockFetch,
  reservation,
  textRequest,
} from "./fixtures.js";
import { collectChunks, mockedContractTransport } from "./suite-harness.js";
import type { ChatContractTarget } from "./suite-target.js";

export function runBudgetEgressSuite(target: ChatContractTarget): void {
  it(`AC-64 releases the reservation when ${target.name} egress is refused`, async () => {
    const mocked = mockFetch(() => jsonResponse(200, target.successJson));
    const budget = memoryBudget();
    const chat = createChatTransport({
      record: target.record,
      authorizer: headerAuthorizer(target.authHeaders),
      egress: denyEgress("refused"),
      budget,
      images: memoryImages(),
      timeoutMs: 1000,
      capability: "translation",
      fetch: mocked.fetch,
    });
    await collectChunks(chat, textRequest());
    expect(mocked.calls).toHaveLength(0);
    expect(budget.released).toEqual([reservation().id]);
  });

  it(`AC-64 releases the reservation when ${target.name} host is not allowed`, async () => {
    const run = mockedContractTransport(
      target,
      () => jsonResponse(200, target.successJson),
      {
        ...target.record,
        baseUrl: "https://evil.example/v1",
      },
    );
    await collectChunks(run.chat, textRequest());
    expect(run.mocked.calls).toHaveLength(0);
    expect(run.budget.released).toEqual([reservation().id]);
  });

  it(`AC-64 records unknown usage when ${target.name} omits usage`, async () => {
    const body = omitUsage(target.successJson);
    const run = mockedContractTransport(target, () => jsonResponse(200, body));
    const chunks = await collectChunks(run.chat, textRequest());
    expect(chunks[0]).toMatchObject({
      ok: true,
      value: { usage: { tokens: "unknown" } },
    });
    expect(run.budget.settledUsage[0]?.tokens).toBe("unknown");
  });
}

function omitUsage(body: unknown): unknown {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return body;
  }
  const copy = { ...(body as Record<string, unknown>) };
  delete copy["usage"];
  delete copy["usageMetadata"];
  return copy;
}
