import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

import { commandOutput, remediationBlock } from "../gate-remediation/block.js";

const script = path.resolve("tools/check-one-slice/check.mjs");

function git(cwd: string, args: string[]) {
  execFileSync("git", args, { cwd, stdio: "pipe" });
}

function initRepo() {
  const root = mkdtempSync(path.join(tmpdir(), "oi-slice-"));
  git(root, ["init"]);
  git(root, ["config", "user.email", "gate@example.com"]);
  git(root, ["config", "user.name", "gate"]);
  writeFileSync(path.join(root, "README.md"), "base\n");
  git(root, ["add", "README.md"]);
  git(root, ["commit", "-m", "chore: base"]);
  return root;
}

function check(root: string, base: string) {
  return spawnSync("node", [script, "--base", base], {
    cwd: root,
    encoding: "utf8",
  });
}

it("rejects two feature slices and allows one slice ui plus core (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    mkdirSync(path.join(root, "packages/features/reader/src/ui"), {
      recursive: true,
    });
    mkdirSync(path.join(root, "packages/features/reader/src/domain"), {
      recursive: true,
    });
    writeFileSync(
      path.join(root, "packages/features/reader/src/ui/pane.ts"),
      "export const n = 1;\n",
    );
    writeFileSync(
      path.join(root, "packages/features/reader/src/domain/sync.ts"),
      "export const n = 1;\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(reader): ui and core"]);
    const oneSlice = check(root, base);
    expect(oneSlice.status).toBe(0);
    expect(commandOutput(oneSlice)).not.toContain("gate-remediation:");

    mkdirSync(path.join(root, "packages/features/notes/src/domain"), {
      recursive: true,
    });
    writeFileSync(
      path.join(root, "packages/features/notes/src/domain/note.ts"),
      "export const n = 1;\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(notes): domain"]);
    const twoSlices = check(root, base);
    expect(twoSlices.status).not.toBe(0);
    expect(commandOutput(twoSlices)).toContain(remediationBlock("G18"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function writeRepoFile(root: string, relativePath: string, contents: string) {
  const full = path.join(root, relativePath);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, contents);
}

function writeParsingRuleSides(
  root: string,
  sides: { textLayer: boolean; fixtures: boolean; worker: boolean },
) {
  if (sides.textLayer) {
    writeRepoFile(
      root,
      "packages/features/parsing/src/domain/text-layer/scan-detect.ts",
      "export const n = 1;\n",
    );
  }
  if (sides.fixtures) {
    writeRepoFile(root, "fixtures/parsing-rules/scan-detect/case.json", "{}\n");
  }
  if (sides.worker) {
    writeRepoFile(
      root,
      "workers/parser/oi_worker/preprocess/scan_detect.py",
      "VALUE = 1\n",
    );
  }
}

it("allows a parsing-rules PR that also carries workers/parser/tests/parsing_rules (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeParsingRuleSides(root, {
      textLayer: true,
      fixtures: true,
      worker: true,
    });
    writeRepoFile(
      root,
      "workers/parser/tests/parsing_rules/test_scan_detect.py",
      "def test_scan_detect() -> None:\n    assert True\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): rules with worker tests"]);
    const result = check(root, base);
    expect(result.status).toBe(0);
    expect(commandOutput(result)).not.toContain("gate-remediation:");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("rejects a parsing-rules PR that carries workers/parser/tests/test_other.py (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeParsingRuleSides(root, {
      textLayer: true,
      fixtures: true,
      worker: true,
    });
    writeRepoFile(
      root,
      "workers/parser/tests/test_other.py",
      "def test_other() -> None:\n    assert True\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): rules with extra worker test"]);
    const result = check(root, base);
    expect(result.status).not.toBe(0);
    expect(commandOutput(result)).toContain(
      "extra file workers/parser/tests/test_other.py",
    );
    expect(commandOutput(result)).toContain(remediationBlock("G18"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("rejects a parsing-rules PR that carries pnpm-lock.yaml (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeParsingRuleSides(root, {
      textLayer: true,
      fixtures: true,
      worker: true,
    });
    writeRepoFile(root, "pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): rules with lockfile"]);
    const result = check(root, base);
    expect(result.status).not.toBe(0);
    expect(commandOutput(result)).toContain("extra file pnpm-lock.yaml");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("does not treat workers/parser/tests/parsing_rules as a worker rule side (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeRepoFile(
      root,
      "workers/parser/tests/parsing_rules/test_scan_detect.py",
      "def test_scan_detect() -> None:\n    assert True\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "test(parser): parsing_rules only"]);
    const result = check(root, base);
    expect(result.status).toBe(0);
    expect(commandOutput(result)).not.toContain("gate-remediation:");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("rejects a parsing-rules PR that is missing the worker pure-rule side (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeParsingRuleSides(root, {
      textLayer: true,
      fixtures: true,
      worker: false,
    });
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): rules without worker"]);
    const result = check(root, base);
    expect(result.status).not.toBe(0);
    expect(commandOutput(result)).toContain(
      "parsing-rules PR is missing worker pure-rule module",
    );
    expect(commandOutput(result)).toContain(remediationBlock("G18"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("allows formula-spans fixtures without worker or text-layer changes (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeRepoFile(
      root,
      "packages/features/parsing/src/domain/formula-spans/formula-spans.ts",
      "export const n = 1;\n",
    );
    writeRepoFile(
      root,
      "fixtures/parsing-rules/formula-spans/empty-input.json",
      "{}\n",
    );
    writeRepoFile(
      root,
      "tools/check-one-slice/check.mjs",
      "export const n = 1;\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): formula span fixtures"]);
    const result = check(root, base);
    expect(result.status).toBe(0);
    expect(commandOutput(result)).not.toContain("gate-remediation:");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("still rejects scan-detect fixtures that omit the worker side (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeParsingRuleSides(root, {
      textLayer: true,
      fixtures: true,
      worker: false,
    });
    writeRepoFile(
      root,
      "fixtures/parsing-rules/formula-spans/empty-input.json",
      "{}\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): mixed fixtures without worker"]);
    const result = check(root, base);
    expect(result.status).not.toBe(0);
    expect(commandOutput(result)).toContain(
      "parsing-rules PR is missing worker pure-rule module",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("still rejects paragraphs fixtures that omit the worker side (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeRepoFile(
      root,
      "packages/features/parsing/src/domain/text-layer/paragraphs.ts",
      "export const n = 1;\n",
    );
    writeRepoFile(
      root,
      "fixtures/parsing-rules/paragraphs/empty-input.json",
      "{}\n",
    );
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): paragraphs without worker"]);
    const result = check(root, base);
    expect(result.status).not.toBe(0);
    expect(commandOutput(result)).toContain(
      "parsing-rules PR is missing worker pure-rule module",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("still requires dual-side files when manifest.json changes (G18)", () => {
  const root = initRepo();
  try {
    const base = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim();
    writeRepoFile(root, "fixtures/parsing-rules/manifest.json", "{}\n");
    git(root, ["add", "."]);
    git(root, ["commit", "-m", "feat(parsing): manifest only"]);
    const result = check(root, base);
    expect(result.status).not.toBe(0);
    expect(commandOutput(result)).toContain(
      "parsing-rules PR is missing worker pure-rule module",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
