import { expect, it } from "vitest";

import * as adapters from "../../src/adapters/index.js";

it("exports sqlite, llm, and migration factories", () => {
  expect(adapters).toHaveProperty("createSqliteTranslationStore");
  expect(adapters).toHaveProperty("createLlmTranslationProvider");
  expect(adapters).toHaveProperty("applyTranslationMigrations");
});
