import { describe, expect, it } from "vitest";

import { parseWholePageJson } from "../../src/adapters/parse-whole-page-json.js";

describe("parse whole page json", () => {
  it("parses a bare JSON object", () => {
    const result = parseWholePageJson('{"page":1,"blocks":[]}');
    expect(result).toEqual({ ok: true, value: { page: 1, blocks: [] } });
  });

  it("unwraps a markdown JSON fence", () => {
    const result = parseWholePageJson('```json\n{"blocks":[]}\n```');
    expect(result).toEqual({ ok: true, value: { blocks: [] } });
  });

  it("extracts JSON wrapped in extra model prose", () => {
    const result = parseWholePageJson(
      'Here is the result:\n{"page":1,"blocks":[{"kind":"other","text":"x"}]}\nThanks.',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value).toEqual({
      page: 1,
      blocks: [{ kind: "other", text: "x" }],
    });
  });

  it("returns invalid_response when the model output is not JSON", () => {
    const result = parseWholePageJson("no structured data");
    expect(result).toEqual({
      ok: false,
      error: { code: "invalid_response", retryable: false },
    });
  });
});
