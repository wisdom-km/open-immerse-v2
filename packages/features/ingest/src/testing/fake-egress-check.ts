import type { EgressCheck, EgressDecision } from "@oi/contracts";

export type FakeEgressCheck = EgressCheck & {
  readonly calls: { vendorId: string; capability: string; host: string }[];
  recognition: EgressDecision;
  translation: EgressDecision;
};

export function createFakeEgressCheck(
  recognition: EgressDecision = "allow",
  translation: EgressDecision = "allow",
): FakeEgressCheck {
  const fake: FakeEgressCheck = {
    calls: [],
    recognition,
    translation,
    check(input) {
      fake.calls.push(input);
      if (input.capability === "translate") {
        return Promise.resolve(fake.translation);
      }
      return Promise.resolve(fake.recognition);
    },
  };
  return fake;
}
