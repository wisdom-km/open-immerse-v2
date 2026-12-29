import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { AppStorage } from "@oi/platform-node";

const MIGRATION_FILE = "0001_ing_document_page_counts.sql";

export function ingestMigrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}

export function ingestMigrationSql(): string {
  return readFileSync(
    fileURLToPath(
      new URL(`../../migrations/${MIGRATION_FILE}`, import.meta.url),
    ),
    "utf8",
  );
}

/** 幂等执行本切片迁移。测试与本机装配可直接调用。 */
export function applyIngestMigrations(storage: AppStorage): void {
  const sql = ingestMigrationSql();
  for (const statement of splitStatements(sql)) {
    storage.execute(statement);
  }
}

function splitStatements(sql: string): string[] {
  return sql
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
