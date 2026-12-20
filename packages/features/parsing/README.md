# parsing

Issue #119 的 `parsing` 切片。文字层规则集 `oi-rules/1`：R1 扫描页判定，R2 段落切分与跨行连字符恢复。规则在 `src/domain/text-layer/`，无 IO、无 PDF 库。

公开 API：`src/index.ts` 与 `src/pure.ts` 导出 `detectScan`、`segmentParagraphs`、`RULESET_VERSION`、`PageTextLayer`、`ScanDetectFeatures`、`Paragraph`、`ParagraphLine`、`SegmentParagraphsInput`、`SegmentParagraphsResult`。

所有者：@wisdom-km。
