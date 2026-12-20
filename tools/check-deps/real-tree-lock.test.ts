import { mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";

import { withRealTreeLock } from "./real-tree-lock.js";

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    mkdirSync: vi.fn(actual.mkdirSync),
    rmSync: vi.fn(actual.rmSync),
    statSync: vi.fn(actual.statSync),
  };
});

const lockDir = path.join(tmpdir(), "oi-real-tree-lock");
const mkdirMock = vi.mocked(mkdirSync);
const rmMock = vi.mocked(rmSync);
const statMock = vi.mocked(statSync);

function errno(code: string): Error {
  return Object.assign(new Error(`${code}: simulated`), { code });
}

function freshStat(): ReturnType<typeof statSync> {
  return { mtimeMs: Date.now() } as ReturnType<typeof statSync>;
}

function staleStat(): ReturnType<typeof statSync> {
  return { mtimeMs: Date.now() - 11 * 60 * 1000 } as ReturnType<
    typeof statSync
  >;
}

afterEach(async () => {
  const actual = await vi.importActual<typeof import("node:fs")>("node:fs");
  vi.restoreAllMocks();
  mkdirMock.mockReset();
  rmMock.mockReset();
  statMock.mockReset();
  mkdirMock.mockImplementation(actual.mkdirSync);
  rmMock.mockImplementation(actual.rmSync);
  statMock.mockImplementation(actual.statSync);
  actual.rmSync(lockDir, { recursive: true, force: true });
});

it("runs the callback when mkdirSync returns transient EPERM then succeeds", () => {
  mkdirMock.mockImplementationOnce(() => {
    throw errno("EPERM");
  });
  statMock.mockReturnValue(freshStat());
  let ran = false;
  withRealTreeLock(() => {
    ran = true;
  });
  expect(ran).toBe(true);
  expect(mkdirMock.mock.calls.length).toBeGreaterThanOrEqual(2);
});

it("throws with timeout context when mkdirSync keeps returning EPERM", () => {
  let now = 1_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.spyOn(Atomics, "wait").mockImplementation(() => {
    now += 120_001;
    return "timed-out";
  });
  mkdirMock.mockImplementation(() => {
    throw errno("EPERM");
  });
  statMock.mockReturnValue(freshStat());
  expect(() => {
    withRealTreeLock(() => undefined);
  }).toThrow(/real-tree lock timed out \(EPERM\)/);
  try {
    withRealTreeLock(() => undefined);
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    if (error instanceof Error) {
      expect(error.cause).toBeInstanceOf(Error);
      if (error.cause instanceof Error && "code" in error.cause) {
        expect(error.cause.code).toBe("EPERM");
      }
    }
  }
});

it("does not throw when finally rmSync hits transient ENOENT, EPERM, or EBUSY", async () => {
  const actual = await vi.importActual<typeof import("node:fs")>("node:fs");
  vi.spyOn(Atomics, "wait").mockReturnValue("timed-out");
  for (const code of ["ENOENT", "EPERM", "EBUSY"]) {
    rmMock.mockImplementation(() => {
      throw errno(code);
    });
    expect(() => {
      withRealTreeLock(() => undefined);
    }).not.toThrow();
    rmMock.mockImplementation(actual.rmSync);
    actual.rmSync(lockDir, { recursive: true, force: true });
  }
});

it("retries stale lock cleanup when rmSync hits transient EPERM", () => {
  mkdirMock
    .mockImplementationOnce(() => {
      throw errno("EEXIST");
    })
    .mockImplementationOnce(() => undefined);
  statMock.mockReturnValue(staleStat());
  rmMock.mockImplementationOnce(() => {
    throw errno("EPERM");
  });
  let ran = false;
  withRealTreeLock(() => {
    ran = true;
  });
  expect(ran).toBe(true);
  expect(rmMock.mock.calls.length).toBeGreaterThanOrEqual(2);
});
