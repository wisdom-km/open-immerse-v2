# PR #336 命令记录

测试提交是 `4dbf24b767159daae45feecf0e510507f615a2c7`（`docs(arch): sync issue 28 day-check items 1-9`）。基线 official main `ad802598ac2a2711d2ec5838c2c6da2cff7cc79a`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。`uv --version` 打印 `uv 0.13.6`。第一轮没有跑全库 `pnpm test`。CI `node` 的 Unit tests 随后失败。没有写密钥。

工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。

## `4dbf24b` 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 93 non-generated lines ("G12")`。`check-file-size` 打印 `apps/desktop/src/main/library-wiring.ts: 604 lines > 600` 与 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败。codegen 后工作区干净 |
| `node tools/check-docs/check.mjs --report-only` | 0 | `check-docs: report-only`。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（201382 bytes）、ARCHITECTURE.md 66 段（391474 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |

磁盘核对：`apps/desktop/src/renderer/` 顶层 35 项，与 `docs/arch/03.md`「当前有」清单一致。`packages/worker-client` 与 `fixtures/corpus` 仍不存在。`packages/features/` 现有 `budget`、`diagnostics`、`document`、`formula`、`formula-source`、`ingest`、`jobs`、`library`、`markdown`、`parsing`、`reader`、`settings`、`term-extraction`、`translation`。

## CI `node` 失败与标题 slug

`410896c` 上 CI run `53091492449` 的 `CI / node` 在 Unit tests 失败：`tools/compare-spec-bytes/compare.test.ts` 的 `keeps root heading slugs identical to origin/main`，2131 passed / 1 failed。原因是根 `ARCHITECTURE.md` 与 `docs/arch/02-05.md` 把 §2.5 标题从「18 个切片」改成「19 个切片」，标题 slug 与 `origin/main` 不一致。正文仍写落地后共 19 个切片。标题与根索引锚点改回 `origin/main` 的「18 个切片」，并去掉对应的 heading amendment。`ARCHITECTURE.md` 因此与 `origin/main` 无 diff。

## `3502cd4249beda42ca8e37a450d84122413b494c` 上的命令

标题 slug 修复提交是 `3502cd4249beda42ca8e37a450d84122413b494c`（`docs(arch): keep section 2.5 heading slug identical to main`）。本文件随后补记这三条命令。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run tools/compare-spec-bytes/compare.test.ts` | 0 | 1 file，14 passed。含 `keeps root heading slugs identical to origin/main`。Type Errors: no errors |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 105 non-generated lines ("G12")`。`check-file-size` 打印 `apps/desktop/src/main/library-wiring.ts: 604 lines > 600` 与 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败。codegen 后工作区干净 |
| `node tools/check-docs/check.mjs --report-only` | 0 | `check-docs: report-only`。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
