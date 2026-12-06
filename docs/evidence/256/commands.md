# PR #256 命令记录

计划提交是 `139f90c037b77b238067a45d76aaa21c83283943`（`docs(ui-kit): 写入 MarkdownView 执行计划并补记五条批准`）。父提交 `052e44244db1f746e5360973ad69db06ed7c497e`。本文件是其后的证据提交。下面第一节的命令跑在该提交的文件内容上，没有再跑。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`，没有产品构建或安装。没有写密钥。未改日志。

## 139f90c 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | strict。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（197056 bytes）、ARCHITECTURE.md 66 段（378597 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |
| `git diff --check` | 0 | 无空白错误 |

`PRD.md`、`ARCHITECTURE.md`、`DESIGN.md`、`docs/design/md-reader.md`、`tools/compare-spec-bytes/manifest.json` 与 `compare.mjs` 未改。没有创建 `packages/ui-kit`。

把 changelog 的 PR 列改成 #256、文件列补上本路径，并把计划的证据链接改成 `docs/evidence/256/commands.md` 之后，在本文件还不存在时又跑了一次：`node tools/check-docs/check.mjs` 退出码 0，findings 0；`node tools/compare-spec-bytes/compare.mjs` 退出码 0，字节数与上表相同；`git diff --check` 退出码 0。写入本文件后再跑了一次 `node tools/check-docs/check.mjs`，退出码 0，findings 0。补上这一句之后又跑了一次，退出码仍是 0，findings 仍是 0。
