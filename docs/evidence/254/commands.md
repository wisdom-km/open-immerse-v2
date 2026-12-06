# PR #254 命令记录

规格正文提交是 `090d3d6e811eb9afa68827638c29f6a81a982c6d`（`docs(design): 写入 M2 Markdown 基础放置与阅读壳规格`）。父提交 `ed6760ceceb64f74a4d805dde65a3262d6dedebb`。本文件是其后的证据提交。上面两则命令跑在该提交的文件内容上，没有再跑。

Node `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。没有跑全库 `pnpm test`，没有跑 `pnpm run check`，没有产品构建或安装。没有写密钥。

## 090d3d6 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `node tools/check-docs/check.mjs` | 0 | strict。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（197056 bytes）、ARCHITECTURE.md 66 段（378597 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |

`DESIGN.md` SHA256 `8318599afe40764503ba33cacdedf56adbe7ac33921e360205f9036e343f838a`。`docs/design/md-reader.md` SHA256 `80131add29b4db1ceea143cc142639f5a0baf8159fcc296c447189bf3b4d4f91`。`tools/compare-spec-bytes/manifest.json` 与 `compare.mjs` 未改。

写入本文件，并把 changelog 的 PR 列改成 #254、文件列补上本路径、台账 17:11 与 17:56 对应位置的「本 PR」改成 PR #254 之后，又跑了一次 `node tools/check-docs/check.mjs`，退出码 0，findings 0。compare 没有再跑。补上这一句之后又跑了一次，退出码仍是 0，findings 仍是 0。
