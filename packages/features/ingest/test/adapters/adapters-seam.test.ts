import { expect, it } from "vitest";

import * as adapters from "../../src/adapters/index.js";

it("exports sqlite page-count store and migration entry points", () => {
  expect(Object.keys(adapters).sort()).toEqual([
    "applyIngestMigrations",
    "createSqlitePageCountStore",
    "ingestMigrationSql",
    "ingestMigrationsDirectory",
  ]);
  expect(adapters.ingestMigrationSql()).toContain(
    "CREATE TABLE IF NOT EXISTS ing_document_page_counts",
  );
  expect(adapters.ingestMigrationsDirectory()).toContain("migrations");
});
