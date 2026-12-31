# PR #334 命令记录

对象提交：`0a55bd5ed4f303a326a40d4f227f300abedc0cfa`。Node v22.23.4。pnpm 10.34.9。基线 `main@440ec37813dfb21065515de1479dbb0e1ba54504`。

| 命令 | 退出码 | 备注 |
| --- | --- | --- |
| `corepack pnpm run typecheck` | 0 | `tsc --noEmit` |
| `corepack pnpm run typecheck:core` | 0 | G14 |
| `corepack pnpm run lint` | 0 | `eslint . --max-warnings 0` |
| `corepack pnpm run check:deps` | 0 | 无 dependency-cruiser 违规 |
| `corepack pnpm run check:format` | 0 | Prettier 通过 |
| `corepack pnpm test` | 0 | 398 files，2126 passed，3 skipped。默认 `commit.gpgsign=true` 时，临时仓库 `git commit` 会卡在 ssh 签名，G18/G7 门禁测试超时；关闭签名后全量通过 |
| `corepack pnpm run check:one-slice` | 1 | G18：同时改 ingest 与 reader |
| `corepack pnpm run check:pr-size` | 0 | 987 non-generated lines。PR 正文有 `G12:` |
| `corepack pnpm run check:commits` | 0 | Conventional Commits |

未跑真机。未改日志。未改 N-10 / N-11 文件。
