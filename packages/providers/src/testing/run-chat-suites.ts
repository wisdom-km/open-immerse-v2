import { runAuthSuite } from "./suite-auth.js";
import { runBudgetEgressSuite } from "./suite-budget-egress.js";
import { runChatSuite } from "./suite-chat.js";
import { runErrorsSuite } from "./suite-errors.js";
import { runStreamingSuite } from "./suite-streaming.js";
import type { ChatContractTarget } from "./suite-target.js";
import { runVisionSuite } from "./suite-vision.js";

export function runChatFormatSuites(target: ChatContractTarget): void {
  runChatSuite(target);
  runVisionSuite(target);
  runStreamingSuite(target);
  runErrorsSuite(target);
  runAuthSuite(target);
  runBudgetEgressSuite(target);
}

export function runRegistrySuites(target: ChatContractTarget): void {
  runAuthSuite(target);
  runErrorsSuite(target);
}
