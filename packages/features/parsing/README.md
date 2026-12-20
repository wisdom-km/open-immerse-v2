# parsing

Issue #119 的 `parsing` 切片。文字层规则集 `oi-rules/1`：R1 扫描页判定，R2 段落切分与跨行连字符恢复。规则在 `src/domain/text-layer/`，无 IO、无 PDF 库。R3 公式边界启发式在 `src/domain/formula-spans/`，只做 TS 侧测试，不纳入 §7.10 双端对拍。

公开 API：`src/index.ts` 与 `src/pure.ts` 导出 `detectScan`、`segmentParagraphs`、`extractFormulaSpans`、`RULESET_VERSION`、`PageTextLayer`、`ScanDetectFeatures`、`Paragraph`、`ParagraphLine`、`SegmentParagraphsInput`、`SegmentParagraphsResult`、`FormulaSpan`、`FormulaSpansResult`。

所有者：@wisdom-km。
