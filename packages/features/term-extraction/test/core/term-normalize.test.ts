import { expect, it } from "vitest";

import {
  normalizeSurface,
  normalizeTermKey,
  normalizeVariants,
  termIdFromSurface,
} from "../../src/pure.js";

it("normalizes keys case-insensitively and collapses spaces", () => {
  expect(normalizeTermKey("  Multi  Head ")).toBe("multi head");
  expect(normalizeSurface("  Multi  Head ")).toBe("Multi Head");
});

it("drops duplicate variants that match the surface", () => {
  expect(
    normalizeVariants("Attention", ["attention", "attentions", ""]),
  ).toEqual(["attentions"]);
});

it("builds a stable term id from the normalized surface", () => {
  expect(termIdFromSurface("Attention")).toBe(termIdFromSurface("attention"));
  expect(termIdFromSurface("Attention")).toMatch(/^t_[0-9a-f]{8}$/);
});
