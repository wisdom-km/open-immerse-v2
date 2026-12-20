import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports budget use cases and pure checks", () => {
  expect(Object.keys(seam).sort()).toEqual(
    [
      "createBudgetGate",
      "createCheckBudget",
      "createGetBudgetStatus",
      "createRelease",
      "createReserve",
      "createSetBudgetLimits",
      "createSettle",
      "createSummarizeUsage",
    ].sort(),
  );
  expect(Object.keys(view)).toContain("checkBudget");
  expect(Object.keys(view)).toContain("defaultBudgetLimits");
});
