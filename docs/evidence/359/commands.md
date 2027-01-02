# 命令日志

PR #359。实现提交 `0def3106eb4f9ba5ae1f4f56efda2a0b5151d12d`。回归修复提交 `c871028a5540638bcf9867db2f274ef3bf747d87`。已合入 `main@d62cf8f2619523d38190e6a8bbbc58d2a72a344a`。日期 2027-01-02。未改日志。没有改 `DESIGN.md`、`docs/design-principles.md`、`docs/design/**`。没有改 `.cursor/environment.json`、`.cursor/install.sh`。没有改 `docs/adr/0016-m8-packaging.md`、`docs/release-checklist.md`。

执行前把 `/home/ubuntu/.nvm/versions/node/v22.23.4/bin` 放在 PATH 前面。工作目录是仓库根，除非另注。测完已删除 `release/` 与 `apps/desktop/out/`。Windows NSIS 与 macOS DMG 未在本 Linux VM 上跑，标「待真机/对应平台核实」。

## check:license:npm

argv：`corepack pnpm run check:license:npm`

退出码 0。输出：`check-license: npm licenses accepted`。未放行 GPL / LGPL / AGPL。`0BSD`、`Python-2.0`、`WTFPL` 已核 `tslib`、`argparse`、`truncate-utf8-bytes` 的 package.json 与许可文本后写入 `unlisted-permissive.json`。

## 定向 vitest

argv：`corepack pnpm exec vitest run apps/desktop/test/packaging-fuses.test.ts apps/desktop/test/main/terms-pdf-text.test.ts`

退出码 0。Test Files 2 passed（2）。Tests 6 passed（6）。Type Errors no errors。

## desktop build

argv：`corepack pnpm --filter desktop run build`

退出码 0。

## package:dir

argv：`corepack pnpm --filter desktop run package:dir`

退出码 0。electron-builder 26.18.0，Electron 45.2.1，产物 `release/linux-unpacked/open-immerse`。`app.asar` 约 39M，4183 条。asar 内有 `/renderer/index.html`、`/renderer/main.js`、`/renderer/main.css`、`/renderer/katex.min.css`、`/renderer/pdf.worker.js`、nowasm fallback、静态 CSS、`/dist/main/index.js`、`/dist/preload/index.cjs`、切片 migrations SQL、`/node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf`。`standard_fonts` 同时出现在 `app.asar.unpacked`。

## verify:fuses

argv：`corepack pnpm --filter desktop run verify:fuses`

退出码 0。

```
Fuses for /agent/repos/open-immerse-v2/release/linux-unpacked/open-immerse
  RunAsNode: expected false, read false [ok]
  EnableNodeOptionsEnvironmentVariable: expected false, read false [ok]
  EnableNodeCliInspectArguments: expected false, read false [ok]
  EnableCookieEncryption: expected true, read true [ok]
  OnlyLoadAppFromAsar: expected true, read true [ok]
  EnableEmbeddedAsarIntegrityValidation: expected true, read true [ok]
  GrantFileProtocolExtraPrivileges: expected false, read false [ok]
ARCHITECTURE §9 fuses match
```

官方 CLI：`corepack pnpm --filter desktop exec electron-fuses read --app ../../release/linux-unpacked/open-immerse`，退出码 0。RunAsNode Disabled；EnableCookieEncryption Enabled；EnableNodeOptionsEnvironmentVariable Disabled；EnableNodeCliInspectArguments Disabled；EnableEmbeddedAsarIntegrityValidation Enabled；OnlyLoadAppFromAsar Enabled；GrantFileProtocolExtraPrivileges Disabled。

## pnpm run check

argv：`corepack pnpm run check`

在实现提交 `0def310` 的干净工作树上跑。退出码 0。`check-one-slice: 0 feature slice(s)`。`check-pr-size: 637 non-generated lines`。`check-license: npm licenses accepted`。`check-commits: subjects match Conventional Commits`。G7 `git diff --exit-code` 通过。

## 回归修复后重跑

在 `c871028` 上，已合入 `origin/main`。

argv：`node tools/check-arch-graph/check.mjs --strict`  
退出码 0。`unmapped 0`。

argv：`corepack pnpm exec vitest run tools/check-arch-graph/check.test.ts`  
退出码 0。Tests 8 passed（8）。

argv：`corepack pnpm exec vitest run tools/check-arch-graph/check.test.ts apps/desktop/test/packaging-fuses.test.ts apps/desktop/test/main/terms-pdf-text.test.ts apps/desktop/test/main/terms-real-device.test.ts`  
退出码 0。Test Files 4 passed（4）。Tests 21 passed（21）。

argv：`corepack pnpm run check`  
退出码 0。`check-pr-size: 872 non-generated lines`。

argv：`corepack pnpm --filter desktop run package:dir`  
退出码 0。

argv：`corepack pnpm --filter desktop run verify:fuses`  
退出码 0。`ARCHITECTURE §9 fuses match`。测完已删除 `release/` 与 `apps/desktop/out/`。

## 未跑

- `pnpm --filter desktop run package:win`：待真机/对应平台核实
- `pnpm --filter desktop run package:mac`：待真机/对应平台核实
- 打包后 GUI 启动与 CSP 窗口实测：本 VM 未做
