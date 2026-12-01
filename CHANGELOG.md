# Changelog

本项目的所有重要变更都记录在此文件中。

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Changed

- 整理公开文档：新增架构说明、路线图、反馈入口与 AI 辅助开发说明。

## [1.1.0] - 2026-12-01

### Added

- AI 主导分析：一次输入返回学习摘要、概念、已有节点匹配、新建节点 / 领域建议与学习建议。
- 逐项确认的提案执行：点亮已有节点、新建节点（可创建后立即点亮）、完整领域规划。
- AI 领域规划：5–10 个节点、阶段/难度与前置关系，可在预览中增删改后原子创建。
- AI 节点草稿：新建节点时可填充标题、别名、简介、难度与建议关联。
- 首次引导的 AI 配置步骤，可跳过并进入手动模式。
- 跟随系统 / 浅色 / 深色三态主题，覆盖页面、弹窗、关系图与庆祝反馈。
- 本地 mock AI 服务与架构文档。

### Changed

- AI 从“可选复核”升级为默认分析器；AI 失败时自动回退本地匹配。
- 节点详情的 AI 建议改为按需请求，降低调用成本。
- 默认最大输出 Token 调整为 2400，适配领域规划。
- 应用版本号统一为 `1.1.0`；安装包、应用内版本显示与变更记录保持一致。

### Fixed

- 修复设置页“启用 AI 主导模式”开关在开启状态下滑块溢出轨道的问题。

### Security

- AI 提案在主进程原子执行，并使用 `analysisId:actionId` 做重复执行保护。
- API Key 继续使用 Electron `safeStorage` 加密，不进入数据、导出或日志。

## [1.0.0] - 2026-12-01

### Added

- 本地优先的 Electron 桌面应用与 JSON 数据存储。
- 技能节点点亮、XP、等级、连续天数、成就与领域通关。
- 领域分组视图、单领域与全屏关系图。
- 领域 / 节点 / 关系增删改、示例技能库、JSON 导入导出。
- 原子写入、备份恢复、导入前备份与 schema 迁移框架。

[Unreleased]: https://github.com/whyzewang/SkillForge/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/whyzewang/SkillForge/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/whyzewang/SkillForge/tree/v1.0.0
