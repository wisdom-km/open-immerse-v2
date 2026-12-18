# 命令日志

PR #268。实现提交 `9e82a7df9c2cb51585bd515efd06692cf35a5b3f`。基线 official main `e4afb71436a3930302b3d4560c645ae8c04d04a6`。日期 2026-12-18。未改日志。没有改 `.github/`、`vitest.config.ts`、`package.json`、`pnpm-lock.yaml`。没有改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`。没有改 `apps/**` 与 `packages/**`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`command -v node` 是该路径，`node -v` 打印 `v22.23.4`。`corepack pnpm --version` 打印 `10.34.9`。默认 PATH 上的 `/exec-daemon/node` 是 v22.24.0，没有用它跑下面的命令。git 不是浅克隆，`git rev-parse --is-shallow-repository` 打印 `false`。实现提交时 `git rev-list --count HEAD` 是 185。`nproc` 是 4。磁盘 `/` 可用约 246G，inode 使用约 3%。`uv` 是 `/home/ubuntu/.local/bin/uv`，`uv 0.13.6`。`workers/parser` 里 `uv run python` 打印 `3.11.18`。没有跑 Python worker 的 ruff、pyright、import-linter、pytest。没有跑 gitleaks。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。墙钟是该条进程的实测耗时，不是 Vitest 自己打印的 Duration。除另注外，命令都在 `9e82a7d` 的干净工作树上跑过。没有把 `pnpm run check` 合成一条再跑一遍；`pnpm check` 里的步骤是逐条跑的。

## 定向 vitest

`GATE_BASE` 未设置。没有 `--testTimeout`。

argv：`corepack pnpm exec vitest run tools/check-commits/message.test.ts tools/check-hotspots/hotspot.test.ts`

开始 `2026-12-18T08:17:13+00:00`。退出码 0。墙钟 1.815s。Vitest Duration 667ms。Test Files 2 passed（2）。Tests 5 passed（5）。Type Errors no errors。失败 0，跳过 0。

## 全量 pnpm test

argv：`corepack pnpm test`

展开是 `vitest run`。没有 `--testTimeout`，没有 `--no-file-parallelism`。这一次的环境里导出了 `GATE_BASE=origin/main`。失败的 4 条用例都给门禁脚本传了 `--base`；这几个脚本在 argv 里有 `--base` 时不用 `GATE_BASE`。

开始 `2026-12-18T08:17:16+00:00`。退出码 1。墙钟 74.73s。Vitest Duration 73.50s。Test Files 3 failed | 231 passed（234）。Tests 4 failed | 1157 passed | 3 skipped（1164）。Type Errors no errors。Vitest 打印 `209 workers spawned`。

4 条失败都是 `Error: Test timed out in 5000ms`，不在本 PR 改的两个文件里：

- `tools/check-one-slice/slice.test.ts` › `rejects two feature slices and allows one slice ui plus core (G18)`
- `tools/check-pr-size/limit.test.ts` › `prints a diff over 600 lines and does not fail with or without a reason`
- `tools/check-pr-size/limit.test.ts` › `prints a contracts-only diff over 200 lines and does not fail`
- `tools/codegen/drift.test.ts` › `codegen leaves a diff when generated output drifted (G7)`

`tools/check-commits/message.test.ts` 与 `tools/check-hotspots/hotspot.test.ts` 不在失败列表里。同一提交没有再跑全量。

## 失败项单独重跑

不是第二次全量。`GATE_BASE` 未设置。没有 `--testTimeout`。

argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts tools/check-pr-size/limit.test.ts tools/codegen/drift.test.ts`

开始 `2026-12-18T08:20:39+00:00`。退出码 0。墙钟 1.657s。Vitest Duration 747ms。Test Files 3 passed（3）。Tests 5 passed（5）。Type Errors no errors。失败 0，跳过 0。

这一次通过不覆盖上面全量的退出码 1。

## typecheck

argv：`corepack pnpm run typecheck`

展开是 `node tools/typecheck.mjs`。`GATE_BASE` 未设置。开始 `2026-12-18T08:21:03+00:00`。退出码 0。墙钟 8.703s。没有类型错误输出。

## typecheck:core

argv：`corepack pnpm run typecheck:core`

展开是 `node tools/gate-remediation/run.mjs --id G14 -- tsc -p tsconfig.core.json --noEmit --pretty false`。`GATE_BASE` 未设置。开始 `2026-12-18T08:21:12+00:00`。退出码 0。墙钟 2.542s。没有类型错误输出。

## check:deps

argv：`corepack pnpm run check:deps`

展开是 `node tools/check-deps/check.mjs`。`GATE_BASE` 未设置。开始 `2026-12-18T08:21:15+00:00`。退出码 0。墙钟 2.300s。打印 `no dependency violations found (531 modules, 1689 dependencies cruised)`。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

`GATE_BASE` 未设置。开始 `2026-12-18T08:21:18+00:00`。退出码 0。墙钟 1.842s。打印 `undocumented 0`、`planned 12`、`unmapped 0`、`index 0`。

## prettier

argv：`corepack pnpm run check:format`

展开是 `node tools/gate-remediation/run.mjs --id G1 -- node tools/check-format/check.mjs`，里面跑 Prettier `--check`。`GATE_BASE` 未设置。开始 `2026-12-18T08:21:21+00:00`。退出码 0。墙钟 5.536s。打印 `All matched files use Prettier code style!`。

## eslint

argv：`corepack pnpm run lint`

展开是 `node tools/gate-remediation/run.mjs --id G2 -- eslint . --max-warnings 0`。`GATE_BASE` 未设置。开始 `2026-12-18T08:21:27+00:00`。退出码 0。墙钟 21.937s。没有告警输出。

## check-docs

argv：`node tools/check-docs/check.mjs`

第一次在写入本文件之前，工作树是 `9e82a7d`。`GATE_BASE` 未设置。开始 `2026-12-18T08:21:49+00:00`。退出码 0。墙钟 0.378s。打印 `links: 0`、`anchors: 0`、`status: 0`、`verbatim: 0`、`tree: 0`、`findings: 0`。

本文件进入工作树后再跑一次。开始 `2026-12-18T08:24:08+00:00`。退出码 0。墙钟 0.366s。打印仍是 `links: 0`、`anchors: 0`、`status: 0`、`verbatim: 0`、`tree: 0`、`findings: 0`。

上一句写入后再跑一次。开始 `2026-12-18T08:24:32+00:00`。退出码 0。墙钟 0.554s。打印仍是 `links: 0`、`anchors: 0`、`status: 0`、`verbatim: 0`、`tree: 0`、`findings: 0`。这一句是该次结果的记录，没有再跑第四次。

## pnpm check 的其余步骤

从 `check:size` 起，环境是 `GATE_BASE=origin/main`。都在 `9e82a7d` 上，当时还没有本文件。

| 命令 | 退出码 | 墙钟 | 打印 |
| --- | --- | --- | --- |
| `corepack pnpm run check:size` | 0 | 1.192s | `1 files over the line hint ("G4")`，`apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，`621 source files scanned`。只打印，不以这个数字失败 |
| `corepack pnpm run check:core-tests` | 0 | 0.684s | `core tests stay on the node project` |
| `corepack pnpm run check:license:npm` | 0 | 1.405s | `npm licenses accepted` |
| `corepack pnpm run check:license:pip` | 0 | 1.231s | `pip licenses accepted` |
| `corepack pnpm run check:license:models` | 0 | 0.665s | `no runtime model manifest` |
| `corepack pnpm run check:one-slice` | 0 | 0.807s | `0 feature slice(s)` |
| `corepack pnpm run check:commits` | 0 | 0.814s | `subjects match Conventional Commits` |
| `corepack pnpm run check:hotspots` | 0 | 0.746s | `line count only, not a dependency or duty check ("G11")` |
| `corepack pnpm run check:pr-size` | 0 | 0.842s | `10 non-generated lines ("G12")` |
| `corepack pnpm run codegen` | 0 | 2.485s | `1 generators` |
| `node tools/gate-remediation/run.mjs --id G7 -- git diff --exit-code` | 0 | 0.136s | 无输出 |

## 没有跑的命令

没有跑 worker 目录里的 ruff、pyright、import-linter、pytest。没有跑 gitleaks。没有跑桌面 e2e。这些不写成通过。
