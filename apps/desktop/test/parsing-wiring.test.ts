import { expect, it } from "vitest";

import { createParseJobIds } from "../src/main/parse-job-ids.js";
import { createJobScopedMultimodalProvider } from "../src/main/parsing-wiring.js";

it("derives a distinct job id for each recognize call", async () => {
  const seen: string[] = [];
  const provider = createJobScopedMultimodalProvider({
    jobIds: createParseJobIds("parse"),
    createProvider(jobId) {
      seen.push(jobId);
      return {
        recognize() {
          return Promise.resolve({ ok: true, value: { jobId } });
        },
      };
    },
  });
  await provider.recognize(request(1));
  await provider.recognize(request(2));
  await provider.recognize(request(1));
  expect(seen).toEqual(["parse-1", "parse-2", "parse-3"]);
  expect(new Set(seen).size).toBe(3);
});

function request(page: number) {
  return {
    pageImage: {
      page,
      mimeType: "image/png" as const,
      bytes: Uint8Array.from([page]),
    },
  };
}
