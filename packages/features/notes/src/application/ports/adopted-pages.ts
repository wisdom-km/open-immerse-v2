import type { Result } from "@oi/kernel";

import type { ReanchorBlock } from "../../domain/anchor-match.js";
import type { NotesFailure } from "../../domain/notes-failure.js";

export type AdoptedPagesSource = {
  listBlocks(
    documentId: string,
  ): Result<readonly ReanchorBlock[], NotesFailure>;
};
