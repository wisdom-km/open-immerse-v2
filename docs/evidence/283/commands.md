# PR #283 命令记录

测试提交是 `359bc2ce66571efe3132b44a59a08a3859335421`（`docs(arch): 同步 compare-spec-bytes 与规格变更记录`）。父提交 `00574495f3559128e58759d657f215603f89f4f3`。基线 official main `549dba800b6322cd1691c6247480064d3850a018`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。没有跑全库 `pnpm test`。没有写密钥。

工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。

第一笔提交只改了 `docs/arch/03.md`。当时 `node tools/compare-spec-bytes/compare.mjs` 退出码 1，`ARCHITECTURE.md differs at byte 43719`。CI `node` job 里 `tools/compare-spec-bytes/compare.test.ts` 为 253 passed / 1 failed。随后按仓库规则追加两条 amendment，并写入本记录。

## `359bc2c` 同一文件内容上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `corepack pnpm exec vitest run tools/compare-spec-bytes/compare.test.ts` | 0 | 1 file，14 passed。Type Errors: no errors |
| `node tools/check-docs/check.mjs` | 0 | `check-docs: strict`。links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0 |
| `node tools/compare-spec-bytes/compare.mjs` | 0 | PRD.md 36 段（200724 bytes）、ARCHITECTURE.md 66 段（385418 bytes）、RULES.md 跨度（2795 bytes）对准 `f8d5d01dc8af81b73689c7229c983192551fa6fe`。68 条路径前缀 |
| `env GATE_BASE=origin/main corepack pnpm check` | 0 | 全部门禁跑完。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 16 non-generated lines ("G12")`。`check-file-size` 打印 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败。codegen 后工作区干净 |

第一回合用户点名的 `corepack pnpm check-docs` 与 `corepack pnpm check-docs -- --strict` 退出码都是 254，因为 `package.json` 没有 `check-docs` 脚本。本回合按现有门禁跑 `node tools/check-docs/check.mjs`。
