# PR #335 命令记录

对象提交：`9db8c4d1bee9b4abe6c7550a0a1e58ff8674a97e`。Node v22.23.4。pnpm 10.34.9。基线 `origin/main@5225d8f5a07102ac9774f0d9243f2291ee727305`。`GATE_BASE=origin/main`。

本文件在开 PR 之后写入，不改变上述 tip 上已跑过的命令结果。

执行前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`。

## check

argv：`GATE_BASE=origin/main corepack pnpm run check`

在 `9db8c4d` 上退出码 0。G4 打印既有提示：`library-wiring.ts` 与 `view-menu-gate.ts` 各 604 行。G12 打印 `594 non-generated lines`。G18 打印 `0 feature slice(s)`。随后 `codegen` 无未提交 diff。

此前实现提交 `e8bee02` 上 `check` 退出码 2：`restart-resume.test.ts` 与 `translation-scheduler.test.ts` 的 `writeBlock` 字面量未满足 branded id。改成与既有测试相同的 `as never` 后，新 tip 上重跑 `check` 通过。

## 全仓 vitest

argv：`corepack pnpm test`

第一次退出码 1。Test Files 1 failed | 397 passed（398）。Tests 1 failed | 2128 passed | 3 skipped（2132）。Type Errors no errors。失败是 `tools/check-one-slice/slice.test.ts` 的 `still rejects scan-detect fixtures that omit the worker side (G18)`，原因 `Test timed out in 5000ms`（该用例记 29232ms）。本 PR 没有改这个文件。

按 RULES §4 只重跑失败项。argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts --test-name-pattern 'still rejects scan-detect fixtures that omit the worker side'`

退出码 0。Tests 1 passed | 9 skipped（10）。这里的 9 skipped 来自 `--test-name-pattern` 过滤，不是门禁 skip。

未跑 Windows 真机。未改日志。未改 N-10 / N-11 文件。未改 PR #238。
