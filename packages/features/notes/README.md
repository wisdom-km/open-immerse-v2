# notes

论文锚点笔记、重锚定、Markdown 导出与按 ID 批量只读。界面在 `src/ui/`，由后续桌面批次装配。

公开 API：`src/index.ts` 转出笔记校验、重锚定打分、Markdown 导出与用例工厂。`createNotesMain` 在 `@oi/feature-notes/main`，不从桶转出，避免把 Node 拉进 core。界面在 `@oi/feature-notes/ui`。`src/pure.ts` 转出 domain 纯函数。

core 规则：`note`（校验）、`anchor-match`（无法唯一重定位）、`markdown-export`。

所有者：@wisdom-km。热点文件：无。
