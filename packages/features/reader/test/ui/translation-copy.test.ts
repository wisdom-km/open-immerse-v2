import { expect, it } from "vitest";

import {
  NOTICE_BUDGET_CAP_UNSET,
  NOTICE_BUDGET_EXHAUSTED,
  NOTICE_CANCELLED,
  NOTICE_CONSENT,
  NOTICE_EGRESS,
  NOTICE_NETWORK,
  NOTICE_PROVIDER,
  NOTICE_READ_FAILED,
  noticeAllowsSettings,
  noticeForCode,
  progressComplete,
  progressLabel,
} from "../../src/ui/translation-copy.js";

it("maps budget codes to placeholder caps without a settings action", () => {
  expect(noticeForCode("budget_exhausted")).toBe(NOTICE_BUDGET_EXHAUSTED);
  expect(noticeForCode("budget_cap_unset")).toBe(NOTICE_BUDGET_CAP_UNSET);
  expect(NOTICE_BUDGET_EXHAUSTED).toContain("占位");
  expect(NOTICE_BUDGET_CAP_UNSET).toContain("每小时 20 次");
  expect(noticeAllowsSettings("budget_exhausted")).toBe(false);
  expect(noticeAllowsSettings("budget_cap_unset")).toBe(false);
});

it("maps consent, egress, cancel, and provider codes", () => {
  expect(noticeForCode("provider_not_configured")).toBe(NOTICE_PROVIDER);
  expect(noticeForCode("consent_required")).toBe(NOTICE_CONSENT);
  expect(noticeForCode("consent_denied")).toBe(NOTICE_CONSENT);
  expect(noticeForCode("egress_refused")).toBe(NOTICE_EGRESS);
  expect(noticeForCode("cancelled")).toBe(NOTICE_CANCELLED);
  expect(noticeForCode("rejected")).toBe(NOTICE_CANCELLED);
  expect(noticeAllowsSettings("egress_refused")).toBe(true);
});

it("maps unknown and read failures without leaking raw text", () => {
  expect(noticeForCode("handler_threw")).toBe(NOTICE_READ_FAILED);
  expect(noticeForCode("not_found")).toBe(NOTICE_READ_FAILED);
  expect(noticeForCode("secret=sk-live")).toBe(NOTICE_NETWORK);
  expect(noticeForCode("Error: stack")).not.toContain("stack");
});

it("labels progress in pages", () => {
  expect(progressLabel("recognize", 2, 8)).toBe("识别 2 / 8 页");
  expect(progressLabel("translate", 3, 8)).toBe("翻译 3 / 8 页");
});

it("labels progress in blocks when the unit is blocks", () => {
  expect(progressLabel("translate", 4, 12, "blocks")).toBe("翻译 4 / 12 块");
  expect(progressLabel("recognize", 1, 3, "pages")).toBe("识别 1 / 3 页");
});

it("treats only finished translation as complete progress", () => {
  expect(progressComplete("recognize", 4, 4)).toBe(false);
  expect(progressComplete("translate", 4, 4)).toBe(true);
  expect(progressComplete("translate", 3, 4)).toBe(false);
});
