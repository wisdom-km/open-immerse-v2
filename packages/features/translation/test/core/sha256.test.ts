import { expect, it } from "vitest";

import { sha256Hex } from "../../src/index.js";

it("matches the SHA-256 digest of an empty string", () => {
  expect(sha256Hex("")).toBe(
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
});

it("matches the SHA-256 digest of abc", () => {
  expect(sha256Hex("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

it("hashes UTF-8 text stably", () => {
  expect(sha256Hex("译文")).toBe(sha256Hex("译文"));
  expect(sha256Hex("译文")).not.toBe(sha256Hex("原文"));
});
