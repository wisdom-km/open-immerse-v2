import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

it("AC-27 keeps packages/features/writing absent", () => {
  expect(existsSync(path.resolve("packages/features/writing"))).toBe(false);
});
