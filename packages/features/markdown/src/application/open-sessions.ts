import type { Result } from "@oi/kernel";

import {
  mdFileFailure,
  type MdFileFailure,
} from "../domain/md-file-failure.js";

export type LiveFile = {
  readonly fileId: string;
  readonly path: string;
  revision: string;
  readonly stop: () => void;
};

export type OpenSessions = {
  save(file: LiveFile): void;
  release(fileId: string): void;
  lookup(fileId: string): LiveFile | undefined;
  close(fileId: string): Result<void, MdFileFailure>;
};

export function createOpenSessions(): OpenSessions {
  const files = new Map<string, LiveFile>();
  return {
    save(file) {
      files.set(file.fileId, file);
    },
    release(fileId) {
      const previous = files.get(fileId);
      if (previous === undefined) {
        return;
      }
      previous.stop();
      files.delete(fileId);
    },
    lookup(fileId) {
      return files.get(fileId);
    },
    close(fileId) {
      const live = files.get(fileId);
      if (live === undefined) {
        return { ok: false, error: mdFileFailure("not_found") };
      }
      live.stop();
      files.delete(fileId);
      return { ok: true, value: undefined };
    },
  };
}
