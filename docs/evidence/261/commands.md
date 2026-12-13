# 命令日志

PR #261。提交 `b5b4c1c92cb4aad07be1e77f011229f9f9c8c4b6`。基线 `a6a0678ae708b7e406e7a0b73594b3c0afc85577`。

执行前核对：`git fetch origin main` 之后 `origin/main` 是 `a6a0678ae708b7e406e7a0b73594b3c0afc85577`。`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 在同一环境打印 `v22.23.4`。

## vitest

argv：`corepack pnpm exec vitest run tools/check-deps/launch-depcruise.test.ts tools/check-arch-graph/check.test.ts`

退出码 0。Test Files 2 passed，Tests 9 passed，Type Errors no errors。失败 0，跳过 0。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。undocumented 0，planned 12，unmapped 0，index 0。

## JSON 图大小

同一工作区用提高后的 `launchDepcruise` 跑 `--output-type json`。`status` 0，`stdout` 973393 字节。main 上的图低于 1 MiB（1048576）。#260 的图约 1.06 MiB，在默认缓冲下被 `ENOBUFS` 截断。

## check

argv：`corepack pnpm run check`

提交 `b5b4c1c92cb4aad07be1e77f011229f9f9c8c4b6` 上跑。退出码 0。

`check-one-slice`：0 feature slice(s)。

`check-pr-size`：8 non-generated lines。

`check-deps`：no dependency violations found（476 modules，1454 dependencies cruised）。

`codegen`：1 generators。随后 `git diff --exit-code` 退出码 0。
