# 命令日志

PR #270。契约提交 `d0d65f3be04f28ba53aaefadba138a281f9e16e3`。基线 official main `da50f64ebfe65a0467e1f48071931c733c8e26d3`。

执行前核对：`.nvmrc` 是 `22.23.4`。跑命令前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。`node -v` 打印 `v22.23.4`，退出码 0。`corepack pnpm --version` 打印 `10.34.9`，退出码 0。没有跑 Python，没有核对 uv。

下面各条的工作目录是仓库根。退出码是该条命令自己的退出码。交接写 `pnpm` 与 `npx vitest`。本仓 AGENTS.md 要求 `corepack pnpm`，所以实际 argv 用 `corepack pnpm` 与 `corepack pnpm exec vitest`。除文末「含证据文件的 diff」外，都在 `d0d65f3` 上跑过。本文件在随后的提交。

## git rev-parse

argv：`git rev-parse origin/main`

退出码 0。打印 `da50f64ebfe65a0467e1f48071931c733c8e26d3`。

## pnpm install

argv：`corepack pnpm install --frozen-lockfile`

退出码 0。打印 `Lockfile is up to date, resolution step is skipped`、`Already up to date`、`Done in 620ms using pnpm v10.34.9`。另有一条警告：`Ignored build scripts: esbuild@0.28.2`。`pnpm-lock.yaml` 没有改动。

## 契约测试

argv：`corepack pnpm exec vitest run packages/contracts`

退出码 0。Test Files 48 passed。Tests 236 passed。Type Errors no errors。

## codegen 与生成文件

argv：`corepack pnpm codegen`

退出码 0。打印 `codegen: 1 generators`。

argv：`git diff --exit-code -- apps/desktop/src/preload/oi.generated.ts apps/desktop/src/renderer/oi-api.d.ts apps/desktop/src/main/ipc/registry.generated.ts`

退出码 0。三个生成文件与基线一致，没有手改。

## pnpm check

argv：`GATE_BASE=origin/main corepack pnpm check`

退出码 0。包含 format、lint、typecheck、`typecheck:core`、`check:deps`、`check:one-slice`、`check:commits`、`check:hotspots`、`check:pr-size`、codegen，以及 G7 的 `git diff --exit-code`。

`check-one-slice` 打印 `0 feature slice(s)`。`check-commits` 打印 subjects match Conventional Commits。`check-pr-size` 打印 `1317 non-generated lines ("G12")`，并打印 `former hint 200`。`check-file-size` 打印既有文件 `apps/desktop/src/main/view-menu-gate.ts: 604 lines > 600`，本分支没有改这个文件。`check-hotspots` 打印 `line count only, not a dependency or duty check ("G11")`。codegen 再次打印 `codegen: 1 generators`。

## check-docs

argv：`node tools/check-docs/check.mjs --strict`

退出码 0。打印 `check-docs: strict`，links 0，anchors 0，status 0，verbatim 0，tree 0，findings 0。

## arch-graph

argv：`node tools/check-arch-graph/check.mjs --strict`

退出码 0。打印 undocumented 0，planned 12，unmapped 0，index 0。

## 全仓 vitest

argv：`corepack pnpm exec vitest run`

退出码 1。Test Files 1 failed | 236 passed（237）。Tests 1 failed | 1181 passed | 3 skipped（1185）。Type Errors no errors。

失败项：`tools/check-one-slice/slice.test.ts` 的 `rejects two feature slices and allows one slice ui plus core (G18)`。信息是 `Test timed out in 5000ms`。该用例自建临时 git 仓库，不读本分支的契约 diff。全仓这一轮开了 211 个 worker。

只重跑失败项。argv：`corepack pnpm exec vitest run tools/check-one-slice/slice.test.ts`

退出码 0。Test Files 1 passed。Tests 1 passed。

本轮没有出现 `tools/spawn-bin/spawn-bin.test.ts` 的失败。没有改 `tools/`。没有把退出码 1 改记成 0。

## git diff

argv：`git diff --name-only origin/main...HEAD`

在 `d0d65f3` 上退出码 0。只打印：

```
packages/contracts/src/index.ts
packages/contracts/src/ipc/markdown-document.ts
packages/contracts/src/ipc/markdown.ts
packages/contracts/src/markdown.ts
packages/contracts/test/ipc-markdown-reader.test.ts
packages/contracts/test/ipc-markdown.test.ts
packages/contracts/test/markdown-document.test.ts
```

argv：`git diff --numstat origin/main...HEAD`

在 `d0d65f3` 上退出码 0。打印：

```
5	0	packages/contracts/src/index.ts
427	0	packages/contracts/src/ipc/markdown-document.ts
112	388	packages/contracts/src/ipc/markdown.ts
18	1	packages/contracts/src/markdown.ts
139	0	packages/contracts/test/ipc-markdown-reader.test.ts
214	6	packages/contracts/test/ipc-markdown.test.ts
5	2	packages/contracts/test/markdown-document.test.ts
```

合计 +920 / −397。

## 行数

argv：`wc -l packages/contracts/src/ipc/markdown.ts`

退出码 0。打印 `264 packages/contracts/src/ipc/markdown.ts`。

## 含证据文件的 diff

提交 `ed30676b79194a9a5fdc5b50938b6b0e2340fcbc` 上再跑。

argv：`git diff --name-only origin/main...HEAD`

退出码 0。打印：

```
docs/evidence/270/commands.md
packages/contracts/src/index.ts
packages/contracts/src/ipc/markdown-document.ts
packages/contracts/src/ipc/markdown.ts
packages/contracts/src/markdown.ts
packages/contracts/test/ipc-markdown-reader.test.ts
packages/contracts/test/ipc-markdown.test.ts
packages/contracts/test/markdown-document.test.ts
```

argv：`git diff --numstat origin/main...HEAD`

退出码 0。`docs/evidence/270/commands.md` 为 `107	0`，其余七个文件与上一节相同。合计在 +920 / −397 之外再加这 107 行。

argv：`wc -l packages/contracts/src/ipc/markdown.ts packages/contracts/src/ipc/markdown-document.ts`

退出码 0。打印 264 与 427。

argv：`node tools/check-docs/check.mjs --strict`

写本文件时、提交 `ed30676` 之前跑过，退出码 0，findings 0。

argv：`corepack pnpm exec prettier --check docs/evidence/270/commands.md`

同一次，退出码 0。

这一节是在 `ed30676` 之后补上的，所以它不在 `ed30676` 里。补上之后、提交之前再跑 `corepack pnpm exec prettier --check docs/evidence/270/commands.md` 与 `node tools/check-docs/check.mjs --strict`，退出码都是 0，findings 0。下一笔只改本文件，`git diff --name-only` 的路径集合不变。
