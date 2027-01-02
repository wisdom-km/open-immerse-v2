import { expect, it } from "vitest";

import {
  citationsFromAnswer,
  parseAnswerCitations,
  stripCitationMarkers,
  verifyCitations,
} from "../../src/index.js";
import { DOCUMENT_ID, sampleBundle } from "../../src/testing/index.js";

it("AC-15 locates a citation that matches page and block on the adopted revision", () => {
  const catalog = sampleBundle().catalog;
  const citations = citationsFromAnswer(
    "见 [cite page=1 block=b1]Attention is all you need.[/cite]",
    catalog,
  );
  expect(citations).toHaveLength(1);
  expect(citations[0]?.status).toBe("located");
  if (citations[0]?.status === "located") {
    expect(citations[0].page).toBe(1);
    expect(citations[0].blockId).toBe("b1");
    expect(citations[0].documentId).toBe(DOCUMENT_ID);
    expect(citations[0].revisionId).toBe(catalog.revisionId);
  }
});

it("AC-15 marks a citation unverified when the page or block cannot be located", () => {
  const catalog = sampleBundle().catalog;
  const citations = verifyCitations(
    parseAnswerCitations("[cite page=9 block=missing]nowhere[/cite]"),
    catalog,
  );
  expect(citations[0]?.status).toBe("unverified");
  expect(citations[0]).not.toHaveProperty("page");
  expect(citations[0]).not.toHaveProperty("blockId");
});

it("AC-15 strips cite markers from the visible answer text", () => {
  expect(
    stripCitationMarkers(
      "见 [cite page=4 block=b1]Attention is all you need.[/cite] 后文",
    ),
  ).toBe("见 Attention is all you need. 后文");
});

it("AC-15 does not locate a short excerpt inside an unrelated word", () => {
  const catalog = sampleBundle().catalog;
  const citations = citationsFromAnswer("[cite page=2]trans[/cite]", catalog);
  expect(citations[0]?.status).toBe("unverified");
});
