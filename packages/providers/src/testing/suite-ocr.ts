import { expect, it } from "vitest";

import { createOcrTransport } from "../index.js";
import { assetId, reservation } from "./fixtures.js";

export function runOcrSuite(): void {
  it("AC-64 returns invalid_request when OCR transport is not in this slice", async () => {
    const result = await createOcrTransport().recognize(
      { assetId: assetId() },
      reservation(),
    );
    expect(result).toMatchObject({
      ok: false,
      error: { kind: "invalid_request" },
    });
  });
}
