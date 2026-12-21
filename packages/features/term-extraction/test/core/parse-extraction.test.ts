import { expect, it } from "vitest";

import { parseExtractionOutput } from "../../src/pure.js";

it("parses a terms object and drops items without a surface", () => {
  const parsed = parseExtractionOutput(
    JSON.stringify({
      terms: [{ surface: "attention" }, { translation: "x" }],
    }),
    1,
    "b1",
  );
  expect(parsed).toHaveLength(1);
  expect(parsed?.[0]?.surface).toBe("attention");
  expect(parsed?.[0]?.blockId).toBe("b1");
});

it("returns undefined when the model output is not JSON", () => {
  expect(parseExtractionOutput("not-json", 1, "b1")).toBeUndefined();
});
