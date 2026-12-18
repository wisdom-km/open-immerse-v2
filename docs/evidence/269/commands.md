# 命令日志

PR #269。计划提交 `036720506521d858a78813b2b86b5691254d6fcd`。基线 official main `6131d6f43ec44c2043da6c02d54269c32337b406`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。没有跑全仓 `pnpm test`。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。除文末两条外，都在 `0367205` 上跑过。本文件和执行计划里的 PR 号在随后的提交。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `6131d6f43ec44c2043da6c02d54269c32337b406`。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。打印 `Lockfile is up to date, resolution step is skipped`、`Already up to date`、`Done in 814ms using pnpm v10.34.9`。另有一条警告：`Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## check-docs

argv：`node tools/check-docs/check.mjs`

退出码 0。打印 `check-docs: strict`，links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0。

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。打印与上一条相同，findings 0。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。打印 undocumented 0，planned 12，unmapped 0，index 0。

## pnpm check

argv：`GATE_BASE=origin/main pnpm check`

退出码 0。包含 format、lint、typecheck、`typecheck:core`、`check:deps`、`check:one-slice`、`check:commits`、`check:hotspots`、codegen，以及 G7 的 `git diff --exit-code`。

`check-one-slice` 打印 `0 feature slice(s)`。`check-commits` 打印 subjects match Conventional Commits。`check-pr-size` 打印 `354 non-generated lines`。`check-file-size` 打印既有文件 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，本分支没有改这个文件，该脚本没有因此退出非 0。codegen 打印 `codegen: 1 generators`。

## git diff --name-only

argv：`git diff --name-only origin/main...HEAD`

在 `0367205` 上退出码 0。只打印：

```
docs/exec-plans/feature-m2-255-md-reader-ui-plan.md
```

包含本文件的那一笔提交之后再跑一次。结果见文末。

## 补证据前再跑 check-docs

工作区里已有本文件，以及执行计划里回填的 PR 号。尚未提交。

argv：`node tools/check-docs/check.mjs`

退出码 0。findings 0。

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。findings 0。

argv：`corepack pnpm exec prettier --check docs/exec-plans/feature-m2-255-md-reader-ui-plan.md docs/evidence/269/commands.md`

退出码 0。打印 `All matched files use Prettier code style!`。补上这一节之后又跑了一次同一条 prettier，退出码仍是 0。

## 含证据文件的 diff

提交 `53c2e0ed87d5d915acd810cc79c4af9212ae695b` 上再跑。

argv：`git diff --name-only origin/main...HEAD`

退出码 0。打印：

```
docs/evidence/269/commands.md
docs/exec-plans/feature-m2-255-md-reader-ui-plan.md
```

没有其他文件。这一节是在该命令之后补上的，所以它不在 `53c2e0e` 里。

提交 `c91bb0c6add588df0ac2da298e582c14a9d62f06` 上再跑同一条。退出码 0。打印的仍是上面两行，没有其他文件。

## 尖端上的 pnpm check

提交 `55d30a52e652761ebd3117549995fe23db5a40aa` 上再跑。

argv：`GATE_BASE=origin/main pnpm check`

退出码 0。`check-pr-size` 打印 `442 non-generated lines`。`check-one-slice` 仍是 0 个 feature 切片。`check-commits` 通过。`check-file-size` 仍只打印既有的 `view-menu-gate.ts` 604 行。codegen 打印 `codegen: 1 generators`。这一节在该命令之后补上，所以不在 `55d30a5` 里。
