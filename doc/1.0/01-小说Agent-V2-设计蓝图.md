# 小说主创 Agent V2 设计蓝图

## 1. 项目背景

当前小说 Agent 旧实现偏向“人工填写复杂设定，AI 辅助补全”，不符合目标产品形态。

新版本决定重新开发，产品核心从“配置式写作工具”切换为“AI 主创型小说 Agent”。

## 2. 产品定位

### 2.1 一句话定位

小说主创 Agent 是一个由 AI 主导完成小说创意、设定、大纲、正文、自检、润色的自动创作系统。

### 2.2 产品目标

让用户用极低操作成本完成小说从 0 到 1 的创作。

用户只需要：

- 选择题材。
- 选择风格。
- 选择篇幅。
- 输入一句可选灵感。
- 选择 AI 生成的方案。
- 对结果提出少量修改意见。

AI 自动完成：

- 创意构思。
- 书名与卖点。
- 世界观。
- 力量体系。
- 地图与势力。
- 主角、反派、配角。
- 主线冲突。
- 分卷大纲。
- 章节大纲。
- 正文生成。
- 章节自检。
- 润色优化。

## 3. 产品原则

### 3.1 AI 为主

AI 是主创导演，不是文本补全工具。

系统默认行为应该是：

```text
用户给方向 → AI 出方案 → 用户选方案 → AI 自动扩展 → AI 自动生成 → AI 自动检查
```

而不是：

```text
用户填写世界观 → 用户填写人物 → 用户填写剧情线 → 用户填写章节 → AI 扩写
```

### 3.2 人工为辅

人工介入点控制在关键决策节点：

| 阶段 | 人工操作 |
|---|---|
| 创建项目 | 选择题材、风格、篇幅，输入可选灵感 |
| 创意阶段 | 选择一个方案、重新生成、提出方向调整 |
| 设定阶段 | 确认、重生成、提出修改意见 |
| 大纲阶段 | 确认、局部修改、重生成 |
| 章节阶段 | 接受、重写、继续下一章、提出修改意见 |

### 3.3 默认极简

默认页面不展示复杂参数。

高级能力后续可以做，但必须隐藏在“高级模式”中，不影响普通用户。

### 3.4 结构化保存

AI 所有关键产物必须入库：

- 创意方案。
- 世界观。
- 人物卡。
- 大纲。
- 章节正文。
- 自检结果。
- 润色结果。
- 用户约束。
- AI 原始响应。

### 3.5 先闭环，后增强

V1.0 的目标不是做到最强，而是跑通完整闭环：

```text
创建项目 → 生成创意 → 选择创意 → 生成设定 → 生成人物 → 生成大纲 → 生成第一章 → 自检 → 润色
```

## 4. 用户核心路径

### 4.1 极简创作入口

用户进入首页，只看到：

```text
题材：玄幻 / 仙侠 / 都市 / 科幻 / 悬疑 / 历史 / 末世 / 自定义
风格：热血爽文 / 权谋成长 / 黑暗复仇 / 轻松搞笑 / 群像史诗 / 自定义
篇幅：短篇 / 中篇 / 长篇 / 系列文
灵感：可选输入
按钮：让 AI 构思小说
```

### 4.2 AI 生成创意方案

AI 生成 3 个方案，每个方案包含：

- 书名。
- 一句话卖点。
- 故事简介。
- 主角设定。
- 金手指。
- 世界观亮点。
- 主要冲突。
- 爽点节奏。
- 推荐理由。

用户选择一个方案进入下一步。

### 4.3 AI 自动生成设定与人物

用户选择方案后，AI 自动生成：

- 世界观。
- 力量体系。
- 修炼等级。
- 地理地图。
- 主要势力。
- 资源体系。
- 禁忌规则。
- 主角人物卡。
- 反派人物卡。
- 重要配角。
- 人物关系。
- 主线冲突。

### 4.4 AI 自动生成章节大纲

V1.0 先生成前 30 章大纲。

每章大纲包含：

- 章节序号。
- 章节标题。
- 章节目标。
- 主要事件。
- 核心冲突。
- 人物变化。
- 伏笔。
- 结尾钩子。
- 预计字数。

### 4.5 AI 生成第一章

AI 根据以下上下文生成第一章：

- 项目基础信息。
- 已选创意。
- 世界观摘要。
- 人物卡摘要。
- 第一章大纲。
- 用户约束。
- 风格要求。

### 4.6 AI 自检与润色

章节生成后自动进入自检：

- 人设一致性。
- 世界观一致性。
- 剧情逻辑。
- 节奏。
- 冲突强度。
- 爽点密度。
- 伏笔。
- 结尾钩子。

然后根据自检结果生成优化版章节。

## 5. 系统总体架构

```text
novel-agent-v2
├── apps/web                 前端应用
├── apps/api                 后端 API 服务
├── packages/shared          共享类型
├── prisma                   数据模型
└── docs                     项目文档
```

### 5.1 前端层

职责：

- 极简创作入口。
- 创意方案展示与选择。
- 设定与大纲展示。
- 章节正文展示。
- 自检结果展示。
- 约束输入。
- 项目状态查看。

### 5.2 API 层

职责：

- 项目 CRUD。
- 创意生成。
- 创意选择。
- 设定生成。
- 人物生成。
- 大纲生成。
- 章节生成。
- 自检生成。
- 润色生成。
- 用户约束管理。
- AI 生成日志查询。

### 5.3 服务层

| 服务 | 职责 |
|---|---|
| ProjectService | 项目创建、状态维护、上下文读取 |
| NovelOrchestrator | 编排 AI 创作流程 |
| PromptService | 管理提示词模板 |
| ConstraintService | 用户约束保存与组装 |
| ContextBuilder | 组装各阶段 AI 输入上下文 |
| LLMClient | 统一模型调用、重试、日志 |
| JsonParser | 解析 / 修复 AI JSON 输出 |

### 5.4 生成器层

| 生成器 | 职责 |
|---|---|
| ConceptGenerator | 生成 3 个创意方案 |
| SettingGenerator | 生成世界观、力量体系、势力 |
| CharacterGenerator | 生成人物卡 |
| OutlineGenerator | 生成前 30 章大纲 |
| ChapterGenerator | 生成章节正文 |
| ReviewGenerator | 生成章节自检 |
| PolishGenerator | 生成优化版正文 |

## 6. 状态机设计

### 6.1 状态枚举

```text
INIT
CONCEPT_GENERATING
CONCEPT_GENERATED
CONCEPT_SELECTED
SETTING_GENERATING
SETTING_GENERATED
CHARACTER_GENERATING
CHARACTER_GENERATED
OUTLINE_GENERATING
OUTLINE_GENERATED
CHAPTER_GENERATING
CHAPTER_GENERATED
CHAPTER_REVIEWING
CHAPTER_REVIEWED
CHAPTER_POLISHING
CHAPTER_POLISHED
READY_FOR_NEXT_CHAPTER
FAILED
```

### 6.2 主状态流

```text
INIT
  ↓
CONCEPT_GENERATING
  ↓
CONCEPT_GENERATED
  ↓
CONCEPT_SELECTED
  ↓
SETTING_GENERATING
  ↓
SETTING_GENERATED
  ↓
CHARACTER_GENERATING
  ↓
CHARACTER_GENERATED
  ↓
OUTLINE_GENERATING
  ↓
OUTLINE_GENERATED
  ↓
CHAPTER_GENERATING
  ↓
CHAPTER_GENERATED
  ↓
CHAPTER_REVIEWING
  ↓
CHAPTER_REVIEWED
  ↓
CHAPTER_POLISHING
  ↓
CHAPTER_POLISHED
  ↓
READY_FOR_NEXT_CHAPTER
```

## 7. 页面设计

### 7.1 首页

路径：

```text
/
```

功能：

- 输入题材。
- 输入风格。
- 输入篇幅。
- 输入灵感。
- 创建项目并生成创意方案。

### 7.2 创意方案页

路径：

```text
/projects/:id/concepts
```

功能：

- 展示 3 个创意方案。
- 选择方案。
- 重新生成。
- 添加快捷约束。

### 7.3 设定与大纲页

路径：

```text
/projects/:id/outline
```

功能：

- 展示世界观。
- 展示人物卡。
- 展示前 30 章大纲。
- 确认并生成第一章。
- 修改意见输入。

### 7.4 章节页

路径：

```text
/projects/:id/chapters/:chapterNo
```

功能：

- 展示章节正文。
- 展示自检结果。
- 展示优化版正文。
- 接受优化版。
- 重新生成本章。
- 继续下一章。

### 7.5 项目详情页

路径：

```text
/projects/:id
```

功能：

- 查看项目基础信息。
- 查看当前状态。
- 查看已生成内容。
- 查看 AI 生成日志。
- 查看用户约束。

## 8. 核心数据模型

详见 `05-数据库与API设计.md`。

核心表包括：

- `novel_project`
- `novel_concept`
- `world_setting`
- `character_card`
- `novel_outline`
- `novel_chapter`
- `chapter_review`
- `project_constraint`
- `ai_generation_log`

## 9. AI 输出规范

### 9.1 输出要求

所有关键生成器必须要求模型输出 JSON。

后端必须保存：

- 原始响应。
- 解析后的结构化对象。
- 解析是否成功。
- 错误信息。
- 模型名称。
- prompt 内容。
- stage 阶段。

### 9.2 失败处理

当 JSON 解析失败：

1. 调用 JSON 修复函数。
2. 修复失败则重试一次。
3. 仍失败则保存原始响应，标记日志失败。
4. 前端提示用户重新生成。

## 10. 风险与规避

### 10.1 AI 输出格式不稳定

解决：

- 明确 JSON schema。
- 使用严格提示词。
- 增加 JSON 修复。
- 增加重试。
- 保存 raw response。

### 10.2 长篇上下文遗忘

V1.0 先不解决完整长篇记忆，只保证第一章闭环。

V1.2 后增加：

- chapter_summary
- story_event
- character_state
- foreshadowing_item

### 10.3 产品又变复杂

解决：

- 默认只保留 4 个输入项。
- 高级配置后续再做。
- 修改意见用自然语言。
- 不使用复杂表单作为主流程。

### 10.4 生成内容质量不稳定

解决：

- 强制自检。
- 强制润色。
- 每章有评分。
- 保留重生成能力。
- 后续引入多阶段审稿。

## 11. V1.0 成功标准

V1.0 完成后，用户可以：

1. 在首页输入“玄幻、热血爽文、长篇、废柴少年觉醒上古龙魂”。
2. 点击一次生成 3 个创意方案。
3. 选择其中一个方案。
4. 系统自动生成完整世界观、人物和前 30 章大纲。
5. 点击生成第一章。
6. 系统生成正文、自检结果和优化版正文。
7. 所有内容可保存、查看、重生成。
