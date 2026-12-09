# PR #258 命令记录

测试提交是 `8330430cfcc7d97a2fa1e383f83446b3f96d5e5f`（`docs(arch): 把目录树里的 ui-kit 标成已建`）。父提交 `e4c75cae7f1b53b9d72cc944a47c50b7cd59f1d5`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。通过的 compare、check-docs、vitest、`git diff --check` 与 check-commits 用的是这一版。失败的那次 compare 发生在改 amendment 之前，当时 `node` 是 v22.23.5。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有写密钥。

## 只改 `docs/arch/03.md`、amendment 仍是「计划中。」

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/compare-spec-bytes/compare.mjs` | 1 | PRD.md 36 段（197056 bytes）与 RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。`ARCHITECTURE.md differs at byte 44945`。该字节在 ui-kit 行：期望仍是「计划中。」，正文已是「已建。」 |

随后只把这一条 amendment 的 `new` 从「计划中。」改为「已建。」。`old` 未改。

## `8330430` 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（197056 bytes）、ARCHITECTURE.md 66 段（378605 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |
| `node tools/check-docs/check.mjs` | 0 | strict。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `corepack pnpm exec vitest run tools/compare-spec-bytes/compare.test.ts tools/check-docs/tree-paths.test.ts` | 0 | 2 files，18 passed。Type Errors: no errors |
| `git diff --check` | 0 | 无空白错误 |
| `node tools/check-commits/check.mjs --base origin/main` | 0 | subjects match Conventional Commits |

changelog 写入后再跑了一次 compare 与 check-docs，退出码仍是 0，字节数与 findings 与上表相同。这几次的工作树就是 `8330430`。

写入本文件并把 changelog 的 PR 列改成 #258 之后，又跑了 `node tools/check-docs/check.mjs` 与 `node tools/compare-spec-bytes/compare.mjs`，退出码都是 0。check-docs 仍是 findings 0。compare 仍是 PRD 197056 bytes、ARCHITECTURE 378605 bytes、RULES 跨度 2795 bytes，68 条路径前缀。`git diff --check` 退出码 0。补上这一句之前又跑了一次 `node tools/check-docs/check.mjs`，退出码 0，findings 0。
