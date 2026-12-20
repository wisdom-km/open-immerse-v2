# budget

预算账本：预留、结算、释放；金额上限与单价未知时的请求数 / 页数 / token 上限（ARCHITECTURE §7.8）。单篇 / 日 / 月金额窗口未设时为不限制。占位次数类上限的具体数字待 Wisdom 批准，本切片不自填（N-14）。

公开 API（`src/index.ts`）：`createReserve`、`createSettle`、`createRelease`、`createCheckBudget`、`createGetBudgetStatus`、`createSetBudgetLimits`、`createSummarizeUsage`、`createBudgetGate`。

纯函数（`src/pure.ts`）：`checkBudget`、`estimateAmount`、`summarizeUsage`、`defaultBudgetLimits`。

所有者：@wisdom-km。热点文件：无。
