# PR #334 命令记录

对象提交：`f0da02ee4b4ce8fc3ac1922dbd89b005acc4c1b5`。Node v22.23.4。pnpm 10.34.9。基线 `origin/main@440ec37813dfb21065515de1479dbb0e1ba54504`。`GATE_BASE=origin/main`。

| 命令 | 退出码 | 备注 |
| --- | --- | --- |
| `corepack pnpm run check:one-slice` | 0 | `check-one-slice: 2 feature slice(s)`。ADR `docs/adr/0015-restart-resume-backend-short-circuit.md` 放行 `reader` 与 `ingest` |
| `corepack pnpm run check` | 0 | G1、G2、typecheck、G14、G4、deps、core-tests、license、G18、commits、G11、G12、codegen 与 `git diff --exit-code` 都过了。G12 打印 1040 条非生成行，PR 正文有 `G12:`。G4 仍只提示既有 `library-wiring.ts` 与 `view-menu-gate.ts` 各 604 行，本 diff 没有改它们 |
| `corepack pnpm test` | 0 | 398 files，2126 passed，3 skipped。默认 `commit.gpgsign=true` 时，临时仓库 `git commit` 会卡在 ssh 签名；关闭签名后全量通过 |

此前实现提交 `0a55bd5` 上 `check:one-slice` 退出码 1，因为同时改了 ingest 与 reader 且当时还没有 ADR。补上 0015 后重跑通过。

未跑真机。未改日志。未改 N-10 / N-11 文件。未改 PR #238。
