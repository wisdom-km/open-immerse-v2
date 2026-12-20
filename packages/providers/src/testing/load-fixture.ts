import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const fixturesRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../fixtures/providers",
);

export function fixturePath(vendor: string, name: string): string {
  return path.join(fixturesRoot, vendor, name);
}

export function readFixtureText(vendor: string, name: string): string {
  return readFileSync(fixturePath(vendor, name), "utf8");
}

export function readFixtureJson(vendor: string, name: string): unknown {
  return JSON.parse(readFixtureText(vendor, name)) as unknown;
}
