# SkillForge

把今天学到的，变成看得见的成长。

SkillForge 是一个**本地优先、开源、游戏化**的个人技能点亮工具。用一句话记录学习内容，AI 自动分析你学了什么、匹配已有技能节点，并推荐点亮哪个节点；没有合适节点时，AI 会提出新建节点甚至完整规划一个新领域。你确认后点亮并获得 XP，通过等级、连续天数、成就和领域通关，把长期提升变成即时可见的正反馈。

- 数据全部保存在本地，可导出 / 导入
- AI 主导分析；关闭 AI 后仍可使用本地匹配与手动模式
- 支持跟随系统 / 浅色 / 深色三态主题
- AI 只给提案，创建与点亮都必须由你确认

![SkillForge 首页](docs/screenshot.png)

## 功能

- **AI 学习分析**：输入「今天看了同济大学高等数学第一章」，一次分析返回“学了什么”、概念标签、匹配节点与推荐动作。
- **逐项确认**：推荐点亮已有节点、新建节点、创建完整领域；每次只执行一个动作，AI 永远不会直接写数据。
- **AI 领域规划**：输入一个学习目标，AI 生成 12–24 个“一天内可完成”的学习单元、难度阶段与前置关系；你可以在预览中增删改后一次性创建。
- **AI 辅助节点**：新建节点时可让 AI 填充标题、别名、简介、难度与建议关联，字段始终可改。
- **本地兜底**：AI 未配置、超时或返回非法结果时，自动回退本地匹配，始终保留手动新建入口。
- **技能树与关系图**：领域分组视图 + 节点关系图（单领域和全屏）；全图按领域分块展示流程关系，领域边框显示名称与节点数，连线按领域着色，前置关系实线带箭头、关联关系虚线不带箭头。
- **成长系统**：每个节点有 XP；个人等级与经验条；连续学习天数（Streak）；成就；领域全部点亮即通关。
- **点亮反馈**：普通点亮、BOSS、领域通关和成就有不同合成音效；可在设置中关闭或调节音量。
- **Boss 节点**：每个领域可有一个高难度 Boss，点亮时有特殊反馈与额外经验。
- **数据安全**：原子写入、自动 `.bak` 备份、损坏恢复、导入前备份、AI 提案执行幂等。

## 快速开始

要求：Node.js 20+、npm。

```bash
npm install
npm run dev
```

首次启动会先引导配置 AI（可跳过并进入手动模式），然后可以选择让 AI 规划第一个领域、载入示例技能库（高等数学 / Python 编程 / 英语写作）、从空白开始或导入备份。

## 打包成桌面应用

```bash
npm run dist
```

产物在 `release/`：

- `SkillForge Setup x.x.x.exe`：NSIS 安装包
- `SkillForge x.x.x.exe`：便携版，双击即用

开发时只有两条常用命令：`npm run dev` 和 `npm run dist`。

### 国内网络

`npm install` 时会通过 `postinstall` 下载 Electron 二进制。如果这一步很慢，先设置镜像再安装：

```powershell
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
npm install
```

Electron 与打包辅助工具默认从 GitHub 下载。网络较慢时使用国内镜像的一键打包脚本：

```bash
npm run dist:cn
```

该脚本会：

- 使用 `npmmirror` 下载 Electron；
- 使用 `npmmirror` 下载 `winCodeSign` 等打包工具；
- 其余流程与 `npm run dist` 相同。

若只想临时指定镜像，也可以手动设置：

```powershell
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run dist
```

> 首次运行如出现 Windows SmartScreen「未知发布者」提示，点击「更多信息 → 仍要运行」即可。

## 数据与备份

打包后的数据目录：

```text
%APPDATA%\SkillForge\skillforge-data.json      # 学习数据
%APPDATA%\SkillForge\skillforge-data.bak.json  # 上一份自动备份
%APPDATA%\SkillForge\skillforge-settings.json  # 设置（API Key 加密，不导出）
```

开发模式使用独立的 `%APPDATA%\SkillForge-dev`，不会污染正式数据。

- 每次修改立即写入，写入前保留上一份 `.bak`。
- 主文件损坏时会自动尝试备份；两者都不可用则显示恢复页，不会静默清空数据。
- 导入数据前会额外生成 `skillforge-data.pre-import-<时间>.json`。
- 设置页可以查看数据路径、打开文件夹、导出 / 导入 JSON。

## AI 主导分析

首次引导会请求配置 AI；也可以在「设置 → AI 主导」中随时设置或关闭。

1. 选择服务商预设，或选择「自定义 OpenAI 兼容接口」；
2. 填写 Base URL、模型名与 API Key；
3. 保存后点击「测试连接」。

支持的预设：DeepSeek、通义千问、Kimi、智谱 GLM、Ollama 本地模型。

每次输入学习记录只调用一次 AI，返回：

- 学习摘要与概念标签；
- 已有节点匹配（含置信度与理由）；
- 推荐动作：点亮已有节点 / 在现有领域新建节点 / 规划完整新领域；
- 简短学习建议。

执行规则：

- AI 只输出提案，不会直接创建或点亮。
- 每个动作都需要你确认；创建节点可以勾选“创建后立即点亮”。
- 创建领域会先打开可编辑预览，确认后原子创建。
- AI 未配置、超时、返回非法 JSON 时自动回退本地匹配，并保留手动入口。
- AI 建议在节点详情中改为按需请求，避免每次打开都产生调用。

API Key 通过 Electron `safeStorage`（Windows DPAPI）加密保存在本地，不会写入学习数据，也不会随导出备份泄露；AI 请求在主进程发出，渲染进程拿不到 Key。

## 主题与声音

顶部栏可以一键切换浅色 / 深色；设置页支持「跟随系统 / 浅色 / 深色」三态。主题会立即生效，并覆盖页面、弹窗、通知、庆祝层、关系图与领域强调色。

点亮音效默认开启，音量默认 60%；设置页可以关闭音效或调节音量，并提供试听按钮。

## 自定义游戏数值

`resources/game-config.json`：

```json
{
  "xpPresets": { "easy": 10, "medium": 25, "hard": 50, "boss": 100 },
  "levelThresholds": [0, 100, 250, 450, 700],
  "achievements": [],
  "matching": {
    "candidateLimit": 3,
    "strongScore": 0.75,
    "possibleScore": 0.45,
    "noMatchBelow": 0.3
  }
}
```

- `levelThresholds` 是累计 XP，必须从 0 开始严格递增。
- 成就指标支持 `nodesLit`、`streakDays`、`domainsCleared`。
- 数值改动需要重新打包才会生效（`resources/` 会被复制到安装目录）。

示例技能库位于 `resources/sample-library.json`，可在空数据时从引导页或首页载入。

## 开发

```bash
npm run dev        # 开发运行
npm run typecheck  # 类型检查
npm test           # 单元测试（Vitest）
npm run build      # 构建
npm run dist       # 打包
npm run dist:cn    # 国内镜像一键打包
```

本地调试 AI 时可以使用仓库自带的 OpenAI 兼容 mock 服务：

```bash
node scripts/mock-ai-server.mjs
```

然后在设置中填写 Base URL `http://127.0.0.1:8787/v1`、任意模型名与任意 Key。
mock 支持学习分析、领域规划、节点草稿；设置 `MOCK_BAD_ONCE=1` 可模拟一次非法 JSON 以测试修复重试。

架构、数据流、测试与发布说明见 [docs/architecture.md](docs/architecture.md)。版本号以 `package.json` 为准，变更记录见 [CHANGELOG.md](CHANGELOG.md)。

## 路线图

以下方向在计划中，顺序和时间可能调整；欢迎在 Issues 中讨论优先级。

- 视频链接解析：把视频内容整理为学习记录，再进入现有 AI 分析流程。
- 学习统计与趋势：按领域、难度和时间查看点亮与 XP 变化。
- 可选的云同步 / 多设备：在保持本地优先的前提下支持备份同步。
- 关系图增强：跨领域前置关系与拖拽布局。
- 分发体验：自动更新与代码签名。

## 反馈与贡献

遇到 Bug、有改进建议或想讨论路线图，欢迎在 [GitHub Issues](https://github.com/whyzewang/SkillForge/issues) 提出。

提交前请先搜索是否已有类似问题；Bug 请附上应用版本、操作系统与复现步骤。请勿在 Issue 中粘贴 API Key、访问令牌或包含个人学习数据的导出文件。

## 开发说明

本项目在开发过程中使用了 AI 辅助工具，用于代码草稿、文档整理和测试用例梳理。所有变更均经过人工审查、类型检查与自动化测试。

## 许可

MIT
