import type { MdContext, MdHeading } from "@oi/contracts";

import type { HeadingSlugState } from "../heading-slug.js";
import type { SyntaxCut } from "./cut-text.js";

export type ReadState = {
  source: string;
  context: MdContext;
  base: number;
  cuts: readonly SyntaxCut[];
  used: HeadingSlugState;
  headings: MdHeading[];
};
