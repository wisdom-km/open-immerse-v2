import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { PRODUCT_LOG_DIRECTORY } from "../domain/log-locations.js";
import { guardDiagRecord } from "@oi/platform-node";

const maxLines = 10000;

export type ProductLogRead = {
  readonly events: readonly unknown[];
  readonly omitted: boolean;
};

export function readProductLog(appDataDirectory: string): ProductLogRead {
  try {
    return readDirectory(appDataDirectory);
  } catch {
    return { events: [], omitted: false };
  }
}

function readDirectory(appDataDirectory: string): ProductLogRead {
  const directory = path.join(appDataDirectory, PRODUCT_LOG_DIRECTORY);
  if (!existsSync(directory)) {
    return { events: [], omitted: false };
  }
  const events: unknown[] = [];
  let omitted = false;
  for (const name of logNames(directory)) {
    const text = readFileSync(path.join(directory, name), "utf8");
    for (const line of text.split("\n")) {
      omitted = takeLine(line, events) || omitted;
    }
  }
  return { events, omitted };
}

function logNames(directory: string): readonly string[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith(".jsonl") && !name.includes(".."))
    .sort();
}

function takeLine(line: string, events: unknown[]): boolean {
  if (line.length === 0) {
    return false;
  }
  if (events.length >= maxLines) {
    return true;
  }
  const parsed = parseLine(line);
  if (parsed !== undefined) {
    events.push(parsed);
  }
  return false;
}

function parseLine(line: string): unknown {
  try {
    return guardDiagRecord(JSON.parse(line));
  } catch {
    return undefined;
  }
}
