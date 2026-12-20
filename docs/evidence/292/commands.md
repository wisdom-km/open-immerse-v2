# PR 292 commands

tip: 09fff0505d0a0cbe7fdbb4f68d353e6ddfb50e76
node: v22.23.4 (/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node)

## vitest
```
Testing types with tsc and vue-tsc is an experimental feature.
Breaking changes might not follow SemVer, please pin Vitest's version when using it.

 RUN  v5.0.5 /agent/repos/open-immerse-v2


 Test Files  3 passed (3)
      Tests  17 passed (17)
Type Errors  no errors
   Start at  13:06:15
   Duration  167ms (import 26%, transform 24%, tests 19%, setup 17%, worker 14%, environment 1%)

exit=0
```

命令：`corepack pnpm exec vitest run apps/desktop/test/pdf-extract`

根 `vitest.config.ts` 收集 `apps/desktop/test/**/*.test.ts`。本次输出为 3 个测试文件、17 条用例。

## check:deps
```

> open-immerse-v2@ check:deps /agent/repos/open-immerse-v2
> node tools/check-deps/check.mjs


✔ no dependency violations found (618 modules, 1962 dependencies cruised)

exit=0
```

## typecheck
```

> open-immerse-v2@ typecheck /agent/repos/open-immerse-v2
> node tools/typecheck.mjs

exit=0
```

## 重跑记录

- 提交 `933cdc869c3dcc3769514c961948661f19d0b83a` 的 CI `node` 与 `worker-health-windows` 失败：`apps/desktop/src/renderer/pdf-extract/vitest.pdf-extract.config.mjs` import 了 `node:path`，触发 `ui-through-seam` 与 `renderer-isolation`。
- 已删除该本地 vitest 配置。3 个单测与夹具 `pdf-extract-fixtures.ts` 现位于 `apps/desktop/test/pdf-extract/`。
- 测试导入 renderer 的 canvas 类型，根 `tsconfig.json` 无 DOM。已从根 tsconfig 排除该目录，并加入 `tsconfig.ui.json`。
- 上表命令在 `09fff0505d0a0cbe7fdbb4f68d353e6ddfb50e76` 上重跑，全部退出码 0。未跑全量 vitest。
