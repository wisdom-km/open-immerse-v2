# PR 292 commands

tip: fcbf406f91620094aaf13c5f5224667e39600f4a
node: v22.23.4 (/home/ubuntu/.nvm/versions/node/v22.23.4/bin/node)

## vitest
```

 RUN  v5.0.5 /agent/repos/open-immerse-v2


 Test Files  3 passed (3)
      Tests  17 passed (17)
   Start at  12:54:04
   Duration  136ms (import 36%, transform 30%, tests 21%, worker 12%)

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
