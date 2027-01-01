# 术语表入口 PR 2 命令记录

测试提交是 `7d87b0752fd8513179df97f8663e8af8ebb838e4`（`fix(desktop): 让术语接线避开架构图的 MAIN 到 DOM 边`）。基线 `origin/main` 是 `cce8c2e0a2b38a6bbaec337390e6c7e83020f071`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。没有写密钥。

## `f86a8e8` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 1 feature slice(s)`。codegen 后工作区干净 |
| `corepack pnpm test` | 1 | 400 个文件：398 passed / 2 failed。2156 个用例：2150 passed / 3 failed / 3 skipped。失败含 `tools/check-arch-graph/check.test.ts` 的 `MAIN → DOM`（`terms-egress.ts` 从 `@oi/feature-term-extraction` 取值导入 `TERM_CAPABILITY`），以及 `tools/check-one-slice/slice.test.ts` 的 5000ms 超时 |

## `7d87b07` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 8684 non-generated lines ("G12")`。codegen 后 `git diff --exit-code` 无输出。`check-file-size` 打印 `apps/desktop/src/main/library-wiring.ts: 613 lines > 600` 与 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败 |
| `node tools/check-arch-graph/check.mjs --strict` | 0 | `undocumented 0`，`unmapped 0`，`index 0` |
| `node tools/check-deps/check.mjs` | 0 | `no dependency violations found (1123 modules, 3934 dependencies cruised)` |
| `corepack pnpm exec vitest run apps/desktop/test/main/terms-wiring.test.ts apps/desktop/test/main/terms-glossary-translation.test.ts tools/check-arch-graph/check.test.ts` | 0 | 3 个文件，19 个用例通过。这次跑在提交前的同一文件内容上 |
| `corepack pnpm test` | 1 | 400 个文件：398 passed / 2 failed。2156 个用例：2151 passed / 2 failed / 3 skipped。失败是 `tools/check-one-slice/slice.test.ts` > `rejects a parsing-rules PR that carries pnpm-lock.yaml (G18)` 与 `tools/codegen/drift.test.ts` > `codegen leaves a diff when generated output drifted (G7)`，都是 `Test timed out in 5000ms`。3 个跳过是本机未设置 `GITLEAKS_BIN` 时 `tools/check-secrets/leak.test.ts` 的 G9 detect。术语接线与术语表翻译用例在这次全量里没有失败 |

## 失败项重跑

冻结 argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts tools/codegen/drift.test.ts`

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| 上面的冻结 argv | 1 | `drift.test.ts` 通过。`slice.test.ts` 10 个用例里 1 个失败：`still rejects scan-detect fixtures that omit the worker side (G18)`，仍是 5000ms 超时 |
| 同一 argv，`--testTimeout=30000` | 0 | 2 个文件，11 个用例通过。未改仓库超时配置。这不是官方全量 `pnpm test` 通过 |

诊断：本机 `commit.gpgsign=true`。G18 与 G7 夹具测试会在临时仓库里 `git commit`，因此会撞上 Vitest 默认 5000ms。按 RULES §4，同一 tip 的全量只跑一次，没有把全量改记成通过。

## 日志

`*.log` 被仓库 `.gitignore` 忽略，不入库。完整输出留在本次 Cloud Agent 的 `/opt/cursor/artifacts/`：`pnpm-check-7d87b07.log`、`pnpm-test-7d87b07.log`。
