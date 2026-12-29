import { ingestMigrationsDirectory } from "@oi/feature-ingest/adapters";
import { readSliceMigrations, type MigrationSource } from "@oi/platform-node";

export function wiredLibraryMigrations(
  settingsDirectory: string,
  extraMigrations: readonly MigrationSource[],
): readonly MigrationSource[] | null {
  const settings = readSliceMigrations("settings", settingsDirectory);
  const ingest = readSliceMigrations("ingest", ingestMigrationsDirectory());
  if (!settings.ok || !ingest.ok) {
    return null;
  }
  return [...settings.value, ...ingest.value, ...extraMigrations];
}
