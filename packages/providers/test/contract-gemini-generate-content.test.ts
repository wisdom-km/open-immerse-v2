import { describe } from "vitest";

import { runChatFormatSuites } from "../src/testing/run-chat-suites.js";
import { geminiGenerateTarget } from "../src/testing/targets.js";

describe("gemini-generate-content shared contract suites", () => {
  runChatFormatSuites(geminiGenerateTarget());
});
