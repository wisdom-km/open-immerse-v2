import { describe } from "vitest";

import { runChatFormatSuites } from "../src/testing/run-chat-suites.js";
import { anthropicMessagesTarget } from "../src/testing/targets.js";

describe("anthropic-messages shared contract suites", () => {
  runChatFormatSuites(anthropicMessagesTarget());
});
