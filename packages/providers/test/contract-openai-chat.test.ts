import { describe } from "vitest";

import { runChatFormatSuites } from "../src/testing/run-chat-suites.js";
import { openaiChatTarget } from "../src/testing/targets.js";

describe("openai-chat shared contract suites", () => {
  runChatFormatSuites(openaiChatTarget());
});
