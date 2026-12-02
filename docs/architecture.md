# SkillForge 架构与实现说明

本文面向希望了解实现或参与贡献的读者，描述当前版本的设计与数据流。用户使用说明见 [README](../README.md)。

## 1. 进程与信任边界

- Electron 主进程持有学习数据与设置，渲染进程只读取快照并通过 IPC 发送命令。
- 窗口启用 `contextIsolation` 与 `sandbox`，preload 只暴露窄接口 `SkillForgeBridge`。
- API Key 由主进程通过 Electron `safeStorage`（Windows 下为 DPAPI）加密保存，不进入学习数据、导出文件或日志。
- AI 请求在主进程发出，渲染进程无法读取 Key。

## 2. 数据与存储

- 数据保存在 `%APPDATA%\SkillForge`；开发模式使用 `%APPDATA%\SkillForge-dev`。
- 学习数据、设置与备份分别写入独立 JSON 文件。
- 写入使用 `write-file-atomic`，写入前保留上一份 `.bak`；主文件损坏时自动尝试备份，两者都不可用则进入恢复页。
- 导入前生成 `skillforge-data.pre-import-<时间>.json`；导入 / 导出使用带版本信息的信封格式。
- `schemaVersion` 与迁移框架从第一版起就存在，便于后续数据结构演进。

## 3. 主题

- `settings.ui.theme` 支持 `system` / `light` / `dark`，默认跟随系统。
- 颜色令牌集中在 `src/renderer/src/styles/globals.css` 的 `--sf-*` 变量，通过 Tailwind v4 `@theme inline` 映射为 `bg-surface`、`text-fg`、`border-line` 等语义类。
- `useThemeSync` 把解析后的主题写入 `data-theme`；主进程同步 `nativeTheme.themeSource` 与窗口背景色。
- 浅色模式下 `domainAccentColor()` 会把领域色向深色混合，保证文字与进度环的对比度。
- `tests/unit/themeContrast.test.ts` 校验两套主题的关键对比度。

## 3.1 图谱布局与声音

- 全图使用 dagre 依赖流程布局，并按领域分块；每个领域有边框、标题和节点数，领域详情复用同一套流程布局。
- 布局只改变节点的显示坐标与连线走向，不修改原始节点/边数组，也不参与 AI 分析、匹配或提案逻辑。
- 连线按领域色着色；前置关系使用实线箭头，关联关系使用虚线且不带箭头。
- 点亮音效由 Web Audio 合成，`settings.ui.soundEnabled` 与 `soundVolume` 控制；不依赖外部音频文件或网络。

## 5. AI 分析流程

1. 渲染端提交学习记录，主进程通过 `analysis:run` 调用一次 AI。
2. AI 返回摘要、概念、已有节点匹配、新建节点 / 领域建议与学习建议。
3. `src/shared/analysis/normalize.ts` 做语义校验：过滤不存在的 ID、去重、限制动作数量、校验领域规划的节点数 / Boss / 环。领域规划以 12–24 个“一天内可完成”的学习单元为目标，按阶段分组。
4. UI 展示分析与动作卡片；用户逐项确认，AI 不会直接写入。
5. `analysis:apply` 在单个 `store.mutate` 中原子执行：
   - 点亮已有节点；
   - 新建节点 + 建议关系（可选创建后立即点亮）；
   - 新建完整领域 + 节点 + 关系。
6. `ProposalApplyService` 使用 `analysisId:actionId` 内存账本防止重复执行；重复请求返回已执行结果，导入或重置数据时清空。

## 5. 本地兜底

- AI 未启用、缺少 Key、超时、返回非法 JSON 或网络失败时，`analyzeLearning` 返回 `source: 'local'`。
- 本地匹配生成点亮建议，并准备一个可编辑的新节点草稿。
- `aiDraftNode` 失败时返回本地草案，不阻塞手动创建。
- `aiPlanDomain` 失败时 UI 显示错误并提供手动领域表单入口。
- 旧 `match:local` / `suggestions:local` 通道保留；节点详情的 AI 建议改为按需请求。

## 6. 本地 mock AI

```bash
node scripts/mock-ai-server.mjs
```

- 地址：`http://127.0.0.1:8787/v1`
- 支持学习分析、领域规划、节点草稿。
- `MOCK_BAD_ONCE=1`：第一次返回非法 JSON，用于测试修复重试。
- 日志只输出请求类型、输入大小与是否携带认证头，不输出 Key。

## 7. 目录与测试

```text
src/
├─ main/       Electron 主进程：存储、IPC、AI、导入导出
├─ preload/    安全桥接（contextBridge）
├─ renderer/   React 界面
└─ shared/     与运行时无关的纯逻辑：schema、游戏引擎、匹配、建议
tests/unit/    核心逻辑单元测试
resources/     游戏配置与示例技能库
```

```bash
npm run typecheck  # TypeScript 类型检查
npm test           # Vitest 单元测试
npm run build      # 构建主进程、preload 与渲染层
npm run dist       # 打包 Windows 安装包与便携版
```

## 8. 设计原则

- 主进程独占数据与密钥；渲染进程只读取快照并发命令。
- AI 只产出提案；创建领域 / 节点 / 关系与点亮在单个事务里原子执行。
- XP 来自只追加的活动流水；等级、Streak、通关状态全部派生，不重复存储。
- 点亮与提案执行都幂等；重复确认不会重复加经验或重复创建。
- 主题使用语义化 CSS 令牌，支持跟随系统 / 浅色 / 深色。
- 游戏数值集中配置，便于调整。

## 9. 版本与发布

- 版本号以 `package.json` 的 `version` 为唯一来源，遵循语义化版本 `MAJOR.MINOR.PATCH`。
- 文档与发布说明使用完整的 `vX.Y.Z`，不省略补丁号。
- 发布流程：
  1. 更新 `CHANGELOG.md`，把 `Unreleased` 改为对应版本与日期；
  2. 执行 `npm version <x.y.z> --no-git-tag-version`；
  3. 运行 `npm run typecheck && npm test`；
  4. 提交 `chore(release): vX.Y.Z`，并打同名标签 `vX.Y.Z`。
- 安装包文件名由 `package.json` 版本自动生成；应用内版本通过 `app.getVersion()` 读取。

## 10. 扩展点

- `src/shared/schema/analysis.ts` 的 `learningInputSchema` 是判别联合；新增输入类型时，只需扩展契约与归一化层，分析接口无需改动。
- 节点草稿、领域规划与提案动作共享 schema；新增动作类型时，应同时补充语义校验、原子执行与 UI 确认路径。
- 后续方向见 README 的[路线图](../README.md#路线图)。
