import { describe, expect, it } from "vitest";

import { checkFormulaSyntax, scanMathDelimiters } from "../../src/pure.js";

describe("formula syntax", () => {
  it("accepts paired inline and block formulas", () => {
    const result = checkFormulaSyntax("见 $x+y$ 与 $$a+b$$");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.spans.map((span) => span.display)).toEqual([
        "inline",
        "block",
      ]);
    }
  });

  it("treats an escaped dollar as text", () => {
    const result = scanMathDelimiters("价格 \\$5 与 $x$");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0]?.tex).toBe("x");
    }
  });

  it("rejects an unpaired inline dollar", () => {
    const result = checkFormulaSyntax("见 $x+y");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("delimiter_unpaired");
    }
  });

  it("rejects an unpaired block delimiter", () => {
    const result = checkFormulaSyntax("$$x+y");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("delimiter_unpaired");
    }
  });

  it("rejects unbalanced braces", () => {
    const result = checkFormulaSyntax("$x^{2$");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("brace_unbalanced");
    }
  });

  it("rejects illegal control characters", () => {
    const result = checkFormulaSyntax("$x\u0001$");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("control_char");
    }
  });

  it("rejects an untrusted latex command", () => {
    const result = checkFormulaSyntax("$\\href{https://example.test}{x}$");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("untrusted_command");
    }
  });

  it("rejects unmatched begin/end environments", () => {
    const result = checkFormulaSyntax("$$\\begin{aligned} x$$");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("damaged_latex");
    }
  });
});
