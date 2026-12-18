import { fileURLToPath } from "node:url";

export { createOpenSessions } from "../application/open-sessions.js";
export type { OpenSessions } from "../application/open-sessions.js";
export type { AssetRegistrar } from "../application/ports/asset-registrar.js";
export type { Delay } from "../application/ports/delay.js";
export type { FileWatcher } from "../application/ports/file-watcher.js";
export type {
  MdFileReader,
  MdFileSnapshot,
} from "../application/ports/md-file-reader.js";
export type { MdReadSignal } from "../application/ports/md-read-signal.js";
export type { PathPick, PathPicker } from "../application/ports/path-picker.js";
export type {
  RecentItem,
  RecentPresence,
  RecentRecord,
  RecentStore,
} from "../application/ports/recent-store.js";
export { createClose } from "../application/use-cases/close.js";
export type {
  CloseFile,
  CloseFileInput,
} from "../application/use-cases/close.js";
export { createGetCapabilities } from "../application/use-cases/get-capabilities.js";
export type { GetCapabilities } from "../application/use-cases/get-capabilities.js";
export { createListRecent } from "../application/use-cases/list-recent.js";
export type { ListRecent } from "../application/use-cases/list-recent.js";
export { createRemoveRecent } from "../application/use-cases/remove-recent.js";
export type { RemoveRecent } from "../application/use-cases/remove-recent.js";
export { createOpenFile } from "../application/use-cases/open-file.js";
export type {
  OpenFile,
  OpenFileDeps,
  OpenFileInput,
  OpenedMarkdownFile,
} from "../application/use-cases/open-file.js";
export { createReadFile } from "../application/use-cases/read-file.js";
export type {
  LoadedMarkdown,
  ReadFile,
  ReadFileDeps,
  ReadFileInput,
} from "../application/use-cases/read-file.js";
export { createNodeMdFileReader } from "./node-md-file-reader.js";
export type { NodeMdFileReaderOptions } from "./node-md-file-reader.js";
export { createNodeFileWatcher } from "./node-file-watcher.js";
export type { FilePathLookup } from "./node-file-watcher.js";
export { createSqliteMdRecentStore } from "./sqlite-md-recent-store.js";
export { createSingleFileAssetRegistrar } from "./single-file-asset-registrar.js";

export function markdownMigrationsDirectory(): string {
  return fileURLToPath(new URL("../../migrations", import.meta.url));
}
