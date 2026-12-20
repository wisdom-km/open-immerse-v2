# settings

解析服务与 M4 三格式 AI 服务配置，以及外发同意核心。密钥经 `file-secret-store` 写入 `secrets.bin`，SQLite 只存元数据与同意记录。返回给调用方的绑定与状态不含 `secret`、`secretRef`、`credentialSlot` 或文件路径。

公开 API：`src/index.ts` 转出解析服务、AI 服务读写与 `createSettingsEgress`。SQLite、迁移目录和 handler 工厂在 `@oi/feature-settings/main`。`src/pure.ts` 转出分类与校验函数。本切片不改 `src/ui/**`。

所有者：@wisdom-km。热点文件：无。
