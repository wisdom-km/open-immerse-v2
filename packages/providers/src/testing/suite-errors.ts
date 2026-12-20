import { expect, it } from "vitest";

import { jsonResponse, textRequest } from "./fixtures.js";
import { collectChunks, mockedContractTransport } from "./suite-harness.js";
import type { ChatContractTarget } from "./suite-target.js";

export function runErrorsSuite(target: ChatContractTarget): void {
  for (const sample of target.errors) {
    it(`AC-64 maps ${target.name} HTTP ${String(sample.status)} to ${sample.kind}`, async () => {
      const run = mockedContractTransport(target, () =>
        jsonResponse(sample.status, sample.body, sample.headers ?? {}),
      );
      const chunks = await collectChunks(run.chat, textRequest());
      expect(chunks[0]).toMatchObject({
        ok: false,
        error: {
          kind: sample.kind,
          httpStatus: sample.status,
          ...(sample.vendorCode === undefined
            ? {}
            : { vendorCode: sample.vendorCode }),
        },
      });
    });
  }
}
