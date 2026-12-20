import { expect, it } from "vitest";

import { imageRequest, jsonResponse, textRequest } from "./fixtures.js";
import { collectChunks, mockedContractTransport } from "./suite-harness.js";
import type { ChatContractTarget } from "./suite-target.js";

export function runVisionSuite(target: ChatContractTarget): void {
  it(`AC-64 sends an image part when ${target.name} vision is enabled`, async () => {
    const run = mockedContractTransport(target, () =>
      jsonResponse(200, target.successJson),
    );
    const chunks = await collectChunks(run.chat, imageRequest());
    expect(chunks[0]?.ok).toBe(true);
    expect(run.mocked.calls[0]?.body).toContain(target.visionNeedle);
  });

  it(`AC-64 sends zero requests when ${target.name} vision is false`, async () => {
    const run = mockedContractTransport(
      target,
      () => jsonResponse(200, target.successJson),
      {
        ...target.record,
        capabilities: { ...target.record.capabilities, vision: false },
      },
    );
    const chunks = await collectChunks(run.chat, imageRequest());
    expect(run.mocked.calls).toHaveLength(0);
    expect(run.budget.released).toEqual(["res_test"]);
    expect(chunks[0]).toMatchObject({
      ok: false,
      error: { kind: "invalid_request" },
    });
  });

  it(`AC-64 still sends text when ${target.name} vision is false`, async () => {
    const run = mockedContractTransport(
      target,
      () => jsonResponse(200, target.successJson),
      {
        ...target.record,
        capabilities: { ...target.record.capabilities, vision: false },
      },
    );
    const chunks = await collectChunks(run.chat, textRequest());
    expect(chunks[0]?.ok).toBe(true);
    expect(run.mocked.calls).toHaveLength(1);
  });
}
