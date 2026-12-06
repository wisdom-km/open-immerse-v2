# PR #253 命令记录

测试提交是 `8591b7120598f3ac195c8f4c09c7469f9ad8597f`（`docs(arch): 按 #28 日检同步目录树四处现状`）。父提交 `61c374d6983a394a34dafcbe1d4f7aa852b401c4`。本文件是其后的证据提交。上面三则命令没有再跑。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`。没有写密钥。

## 8591b71 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | strict。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（197056 bytes）、ARCHITECTURE.md 66 段（378597 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |
| `corepack pnpm exec vitest run tools/compare-spec-bytes/compare.test.ts tools/check-docs/tree-paths.test.ts` | 0 | 2 files，18 passed。Type Errors: no errors |

写入本文件并把 changelog 的 PR 列改成 #253 之后，又跑了一次 `node tools/check-docs/check.mjs`，退出码 0，findings 0。compare 与 vitest 没有再跑。补上这一句之后又跑了一次，退出码仍是 0，findings 仍是 0。
