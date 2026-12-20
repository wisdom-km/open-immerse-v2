import { mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const defaultLockDir = path.join(tmpdir(), "oi-real-tree-lock");
const staleMs = 10 * 60 * 1000;
const acquireWaitMs = 120_000;
const retrySleepMs = 50;
const removeAttempts = 8;

function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function errorCode(error: unknown): string {
  if (error instanceof Error && "code" in error) {
    return String(error.code);
  }
  return "";
}

function isAcquireRetry(code: string): boolean {
  return code === "EEXIST" || code === "EPERM";
}

function isTransientRemove(code: string): boolean {
  return code === "ENOENT" || code === "EPERM" || code === "EBUSY";
}

function lockIsStale(lockDir: string): boolean {
  try {
    return Date.now() - statSync(lockDir).mtimeMs > staleMs;
  } catch (error) {
    return errorCode(error) === "ENOENT";
  }
}

function removeLockDir(lockDir: string): void {
  for (let attempt = 1; attempt <= removeAttempts; attempt += 1) {
    try {
      rmSync(lockDir, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOENT") {
        return;
      }
      if (!isTransientRemove(code)) {
        throw error;
      }
      if (attempt === removeAttempts) {
        return;
      }
      sleep(retrySleepMs);
    }
  }
}

function acquireLock(lockDir: string): void {
  const deadline = Date.now() + acquireWaitMs;
  for (;;) {
    try {
      mkdirSync(lockDir);
      return;
    } catch (error) {
      const code = errorCode(error);
      if (!isAcquireRetry(code)) {
        throw error;
      }
      if (Date.now() > deadline) {
        throw new Error(`real-tree lock timed out (${code})`, {
          cause: error,
        });
      }
      if (lockIsStale(lockDir)) {
        removeLockDir(lockDir);
      }
      sleep(retrySleepMs);
    }
  }
}

/** Serializes temp worktree add and remove on this repo. */
export function withRealTreeLock(
  run: () => void,
  lockDir: string = defaultLockDir,
): void {
  acquireLock(lockDir);
  try {
    run();
  } finally {
    removeLockDir(lockDir);
  }
}
