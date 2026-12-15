import { fileURLToPath } from "node:url";

export { createNodeMdFileReader } from "./node-md-file-reader.js";
export type { NodeMdFileReaderOptions } from "./node-md-file-reader.js";
export { createNodeFileWatcher } from "./node-file-watcher.js";
export type { FilePathLookup } from "./node-file-watcher.js";
export { createSqliteMdRecentStore } from "./sqlite-md-recent-store.js";
export { createSingleFileAssetRegistrar } from "./single-file-asset-registrar.js";

export function markdownMigrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}
