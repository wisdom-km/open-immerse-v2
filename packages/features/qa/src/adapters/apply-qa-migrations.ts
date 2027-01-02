import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { AppStorage } from "@oi/platform-node";

const MIGRATION_FILE = "0001_qa_sessions.sql";

export function qaMigrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}

export function qaMigrationSql(): string {
  return readFileSync(
    fileURLToPath(
      new URL(`../../migrations/${MIGRATION_FILE}`, import.meta.url),
    ),
    "utf8",
  );
}

export function applyQaMigrations(storage: AppStorage): void {
  for (const statement of splitStatements(qaMigrationSql())) {
    storage.execute(statement);
  }
}

function splitStatements(sql: string): string[] {
  return sql
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
