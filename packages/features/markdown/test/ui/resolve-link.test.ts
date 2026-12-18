import type { ResolvedLink } from "@oi/contracts";
import { expect, it } from "vitest";

import { resolveLink } from "../../src/ui/resolve-link.js";

const links: readonly ResolvedLink[] = [
  {
    kind: "external",
    url: "https://example.test/paper",
    raw: "https://example.test/paper",
  },
  { kind: "inactive", raw: "#intro", reason: "anchor" },
  { kind: "inactive", raw: "note.md", reason: "relative" },
];

it("finds a resolved link by destination without parsing the scheme", () => {
  expect(resolveLink("https://example.test/paper", links)).toEqual(links[0]);
  expect(resolveLink("#intro", links)).toEqual(links[1]);
});

it("returns undefined when destination is absent so the caller only displays", () => {
  expect(resolveLink("https://missing.test", links)).toBeUndefined();
});
