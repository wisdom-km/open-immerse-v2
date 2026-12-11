import type { Result } from "@oi/kernel";

import type { MdFileFailure } from "../../domain/md-file-failure.js";
import type { OpenSessions } from "../open-sessions.js";

export type CloseFileInput = {
  readonly fileId: string;
};

export type CloseFile = (input: CloseFileInput) => Result<void, MdFileFailure>;

export function createClose(sessions: OpenSessions): CloseFile {
  return (input) => sessions.close(input.fileId);
}
