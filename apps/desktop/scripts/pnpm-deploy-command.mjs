import path from "node:path";
import process from "node:process";

import { corepackBin } from "../../../tools/spawn-bin/corepack-bin.mjs";

const jsEntry = /\.(cjs|mjs|js)$/i;

export function pnpmDeployArgs(target) {
  return ["--filter", "desktop", "deploy", "--prod", "--legacy", target];
}

export function pnpmDeployCommand(input) {
  const target = input.target;
  const execPath = input.execPath ?? process.execPath;
  const platform = input.platform ?? process.platform;
  const npmExecPath = input.npmExecPath ?? process.env.npm_execpath;
  const deployArgs = pnpmDeployArgs(target);
  if (isJsEntry(npmExecPath)) {
    return nodeCli(execPath, npmExecPath, deployArgs);
  }
  const corepack = corepackBin(execPath, input.pathApi ?? path, input.exists);
  if (corepack !== undefined) {
    return {
      command: execPath,
      args: [corepack, "pnpm", ...deployArgs],
    };
  }
  if (platform === "win32") {
    return windowsCorepack(deployArgs);
  }
  return { command: "corepack", args: ["pnpm", ...deployArgs] };
}

function isJsEntry(value) {
  return typeof value === "string" && jsEntry.test(value);
}

function nodeCli(execPath, entry, deployArgs) {
  const base = path.basename(entry).toLowerCase();
  if (base.includes("corepack")) {
    return { command: execPath, args: [entry, "pnpm", ...deployArgs] };
  }
  return { command: execPath, args: [entry, ...deployArgs] };
}

function windowsCorepack(deployArgs) {
  return {
    command: "cmd.exe",
    args: ["/d", "/s", "/c", windowsCommandLine(deployArgs)],
  };
}

function windowsCommandLine(deployArgs) {
  return ["corepack", "pnpm", ...deployArgs].map(quoteCmdArg).join(" ");
}

function quoteCmdArg(value) {
  if (!/[\s"]/u.test(value)) {
    return value;
  }
  return `"${value.replaceAll('"', '\\"')}"`;
}
