# PR #294 命令记录

日期：2026-12-20（Asia/Shanghai）。所在提交：`c7fa390fb8b73e305778ab9b17df77a0dd039d67`。
Node：`/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 在 PATH 前面。未跑全量 `vitest`。未跑 `pnpm run check`。
仓库 `.gitignore` 忽略 `*.log`，完整输出记在本文。

| 命令 | 退出码 | 摘要 |
| --- | --- | --- |
| `corepack pnpm exec vitest run packages/features/settings/test/core packages/features/settings/test/adapters` | 0 | 8 files / 45 tests 通过。Type Errors 无 |
| `corepack pnpm run typecheck` | 0 | `node tools/typecheck.mjs` |
| `corepack pnpm run lint` | 0 | G2，`--max-warnings 0` |
| `corepack pnpm run check:format` | 0 | G1，All matched files use Prettier code style |
| `node tools/check-arch-graph/check.mjs` | 0 | undocumented 0，unmapped 0，index 0 |

```
SHA=c7fa390fb8b73e305778ab9b17df77a0dd039d67
=== vitest settings core+adapters ===
 RUN  v5.0.5 /agent/repos/open-immerse-v2
 Test Files  8 passed (8)
      Tests  45 passed (45)
Type Errors  no errors
vitest_exit=0
=== typecheck ===
> open-immerse-v2@ typecheck
> node tools/typecheck.mjs
typecheck_exit=0
=== lint ===
> open-immerse-v2@ lint
> node tools/gate-remediation/run.mjs --id G2 -- eslint . --max-warnings 0
lint_exit=0
=== check:format ===
> open-immerse-v2@ check:format
> node tools/gate-remediation/run.mjs --id G1 -- node tools/check-format/check.mjs
Checking formatting...
All matched files use Prettier code style!
format_exit=0
=== arch-graph ===
arch-graph: undocumented 0
arch-graph: planned 11
arch-graph: unmapped 0
arch-graph: index 0
arch_exit=0
```
