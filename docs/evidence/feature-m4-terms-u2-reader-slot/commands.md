# 术语表入口 U2 阅读器插槽命令记录

测试提交是 `c84d220cdafb82ff24b4b9d139c682a08ce62925`（`feat(reader): 加上术语侧栏插槽与 F6 循环`）。基线 `origin/main` 是 `60f4b660110b553237ec098684e07dbf2c822e39`。本文件是其后的证据提交。

钉住的 Node 是 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node`，版本 v22.23.4。`corepack pnpm --version` 打印 `10.34.9`。工作目录是仓库根。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。没有写密钥。

## `c84d220` 上的命令

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `GATE_BASE=origin/main corepack pnpm run check` | 0 | 全部门禁跑完。`check-one-slice: 1 feature slice(s)`。`check-pr-size: 1245 non-generated lines ("G12")`，提交说明含 `G12:`。codegen 后工作区干净，随后的 `git diff --exit-code` 无输出。`check-file-size` 打印既有的 `apps/desktop/src/main/library-wiring.ts: 613 lines > 600` 与 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，不因此失败 |
| `corepack pnpm exec vitest run packages/features/reader/test/ui` | 0 | 25 个文件，163 个用例通过。含新增的 `reader-sidebar-slot.test.tsx` |

## 日志

`*.log` 被仓库 `.gitignore` 忽略，不入库。完整输出留在本次 Cloud Agent 的 `/opt/cursor/artifacts/`：`pnpm-check-c84d220.log`、`reader-ui-tests-c84d220.log`。
