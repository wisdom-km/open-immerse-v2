import { expect, it } from "vitest";

import {
  attachConsentResume,
  createConsentWaitList,
} from "../../src/main/consent-resume.js";
import type { SettingsEgressHost } from "../../src/main/settings-egress-host.js";

it("clears waiting documents when consent is refused or dismissed", () => {
  const waits = createConsentWaitList();
  waits.wait("vendor-a", "doc-a");
  const host = fakeHost();
  const dismissed: string[] = [];
  attachConsentResume(host, {
    onGranted() {
      return undefined;
    },
    onDismissed(vendorId) {
      waits.clear(vendorId);
      dismissed.push(vendorId);
    },
  });
  expect(host.answer({ requestId: "req-1", granted: false })).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(dismissed).toEqual(["vendor-a"]);
  expect(waits.take("vendor-a")).toEqual([]);
  waits.wait("vendor-a", "doc-a");
  expect(host.answer({ requestId: "req-2", granted: null })).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(waits.take("vendor-a")).toEqual([]);
});

it("resumes waiting documents only after consent is granted", () => {
  const waits = createConsentWaitList();
  waits.wait("vendor-a", "doc-a");
  const host = fakeHost();
  const granted: string[] = [];
  attachConsentResume(host, {
    onGranted(vendorId) {
      granted.push(...waits.take(vendorId));
    },
    onDismissed(vendorId) {
      waits.clear(vendorId);
    },
  });
  expect(host.answer({ requestId: "req-1", granted: true })).toEqual({
    ok: true,
    value: { vendorId: "vendor-a" },
  });
  expect(granted).toEqual(["doc-a"]);
});

function fakeHost(): SettingsEgressHost {
  return {
    check() {
      return Promise.resolve("ask");
    },
    promptEnabled() {
      return true;
    },
    setPrompt() {
      return { ok: true };
    },
    listDestinations() {
      return { ok: true, value: [] };
    },
    listConsentRecords() {
      return [];
    },
    answer() {
      return { ok: true, value: { vendorId: "vendor-a" } };
    },
    withdraw() {
      return { ok: true };
    },
    subscribeConsentRequired() {
      return () => undefined;
    },
  };
}
