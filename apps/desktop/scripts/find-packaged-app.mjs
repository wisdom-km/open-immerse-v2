import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const linuxBinaries = new Set(["open-immerse", "Open Immerse", "desktop"]);

export function findPackagedApp(releaseRoot) {
  if (!existsSync(releaseRoot)) {
    return undefined;
  }
  return (
    firstWinUnpacked(releaseRoot) ??
    firstLinuxUnpacked(releaseRoot) ??
    firstMacApp(releaseRoot)
  );
}

export function isInstallerBinary(name) {
  const lower = name.toLowerCase();
  return (
    lower.includes("setup") ||
    lower.startsWith("uninstall") ||
    lower.includes("uninstall")
  );
}

function firstWinUnpacked(releaseRoot) {
  const directory = path.join(releaseRoot, "win-unpacked");
  for (const name of listNames(directory)) {
    if (!name.endsWith(".exe") || isInstallerBinary(name)) {
      continue;
    }
    const current = path.join(directory, name);
    if (statSync(current).isFile()) {
      return current;
    }
  }
  return undefined;
}

function firstLinuxUnpacked(releaseRoot) {
  const directory = path.join(releaseRoot, "linux-unpacked");
  for (const name of listNames(directory)) {
    if (!linuxBinaries.has(name)) {
      continue;
    }
    const current = path.join(directory, name);
    if (statSync(current).isFile()) {
      return current;
    }
  }
  return undefined;
}

function firstMacApp(releaseRoot) {
  for (const name of listNames(releaseRoot)) {
    if (!name.startsWith("mac")) {
      continue;
    }
    const found = findAppBundle(path.join(releaseRoot, name));
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

function findAppBundle(directory) {
  for (const name of listNames(directory)) {
    const current = path.join(directory, name);
    if (!statSync(current).isDirectory()) {
      continue;
    }
    if (name.endsWith(".app")) {
      return current;
    }
    const nested = findAppBundle(current);
    if (nested !== undefined) {
      return nested;
    }
  }
  return undefined;
}

function listNames(directory) {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).sort();
}
