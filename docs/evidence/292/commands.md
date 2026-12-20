# PR 292 commands

tip: c535478b6968b2f7ea53595aa8ba53b87243a710
node: v22.23.4 (/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node)

## vitest
```

 RUN  v5.0.5 /agent/repos/open-immerse-v2


 Test Files  3 passed (3)
      Tests  17 passed (17)
   Start at  13:00:02
   Duration  134ms (import 38%, transform 27%, tests 21%, worker 13%)

exit=0
```

## typecheck
```

> open-immerse-v2@ typecheck /agent/repos/open-immerse-v2
> node tools/typecheck.mjs

exit=0
```

## lint
```

> open-immerse-v2@ lint /agent/repos/open-immerse-v2
> node tools/gate-remediation/run.mjs --id G2 -- eslint . --max-warnings 0

exit=0
```

## check:format
```

> open-immerse-v2@ check:format /agent/repos/open-immerse-v2
> node tools/gate-remediation/run.mjs --id G1 -- node tools/check-format/check.mjs

Checking formatting...
All matched files use Prettier code style!
exit=0
```

## check:deps
```

> open-immerse-v2@ check:deps /agent/repos/open-immerse-v2
> node tools/check-deps/check.mjs


✔ no dependency violations found (619 modules, 1962 dependencies cruised)

exit=0
```

## check-arch-graph
```
arch-graph: undocumented 0
arch-graph: planned 11
arch-graph: unmapped 0
arch-graph: index 0
arch-edge-planned	ADP	PV
arch-edge-planned	ADP	PY
arch-edge-planned	ADP	WC
arch-edge-planned	MAIN	PV
arch-edge-planned	PRE	C
arch-edge-planned	PV	C
arch-edge-planned	PV	K
arch-edge-planned	PV	PN
arch-edge-planned	PY	C
arch-edge-planned	UI	UK
arch-edge-planned	WC	C
exit=0
```

## CI 重跑记录

提交 `933cdc869c3dcc3769514c961948661f19d0b83a` 的 `node` 与 `worker-health-windows` 在 Check / Check deps 失败：`vitest.pdf-extract.config.mjs` 从 renderer 目录 import 了 `node:path`。改为 `import.meta.dirname` 后，上表命令在 `c535478b6968b2f7ea53595aa8ba53b87243a710` 上重跑通过。
