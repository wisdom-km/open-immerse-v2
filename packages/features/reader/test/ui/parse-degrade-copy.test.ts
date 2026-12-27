import { expect, it } from "vitest";

import {
  PARSE_UNCONFIGURED_SENTENCE,
  parseDegradeSentence,
} from "../../src/ui/parse-degrade-copy.js";
import type { ParseCapabilityView } from "../../src/ui/reader-client.js";

it("returns the approved sentence when the seam is unconfigured", () => {
  expect(parseDegradeSentence({ ok: true, state: "unconfigured" })).toBe(
    PARSE_UNCONFIGURED_SENTENCE,
  );
  expect(PARSE_UNCONFIGURED_SENTENCE).toBe("AI 服务尚未配置。");
});

it("returns an empty sentence when configured or the read failed", () => {
  const silent: ParseCapabilityView[] = [
    { ok: true, state: "configured" },
    { ok: false, code: "storage_corrupt" },
    { ok: false, code: "secret_unavailable" },
    { ok: false, code: "handler_threw" },
    { ok: false, code: "sender_rejected" },
  ];
  for (const view of silent) {
    expect(parseDegradeSentence(view)).toBe("");
  }
});
