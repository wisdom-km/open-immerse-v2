import { expect, it } from "vitest";

import * as seam from "../../src/index.js";
import * as view from "../../src/pure.js";

it("exports pipeline factories and keeps pure functions on the pure seam", () => {
  expect(Object.keys(view).sort()).toEqual([
    "decideNextIngestStep",
    "decidePageExtractMode",
    "egressBlocks",
    "ingestFailure",
    "layoutEnabled",
    "needsWholePageRecognition",
    "pageDone",
    "recognitionHas",
    "viewStartsPipeline",
  ]);
  expect(Object.keys(seam).sort()).toEqual([
    "createIngestIpcHandlers",
    "createOpenDocument",
    "createResumeIngest",
    "createStartPipeline",
    "ingestFailure",
    "openFailure",
  ]);
});
