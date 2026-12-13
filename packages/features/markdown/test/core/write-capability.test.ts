import { expect, it } from "vitest";

import { createGetCapabilities } from "../../src/index.js";

it("AC-54 returns canWrite false", () => {
  expect(createGetCapabilities()()).toEqual({
    ok: true,
    value: { canWrite: false },
  });
});
