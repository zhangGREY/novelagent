# 小说主创 Agent V2 完整设计与 V0.0-V1.0 实施方案



---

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


---

# V0.0 基础骨架详细设计实现方案

## 1. V0.0 目标

V0.0 不追求完整小说生成，只搭建干净、可扩展的新项目基础骨架。

V0.0 完成后，需要具备：

- 新项目目录结构。
- 前端基础页面。
- 后端 API 服务。
- 数据库连接。
- Prisma 数据模型初版。
- 项目创建与查询。
- LLMClient 模型调用封装。
- PromptService 提示词管理。
- AI 生成日志。
- 统一错误处理。
- Mock LLM 模式，方便无模型时开发调试。

## 2. V0.0 不做什么

V0.0 暂不实现：

- 创意方案生成完整业务。
- 世界观生成。
- 人物生成。
- 大纲生成。
- 正文生成。
- 自检润色。
- 多 Agent。
- 长篇记忆。
- 高级模式。
- 旧项目兼容。

## 3. 推荐技术栈

### 3.1 前端

推荐：

```text
Next.js + React + TypeScript + Tailwind CSS
```

原因：

- 前端页面开发快。
- 适合 Codex 生成和维护。
- 后续可以用同一套 TypeScript 类型。
- UI 可快速迭代。

### 3.2 后端

推荐：

```text
Node.js + TypeScript + Fastify 或 NestJS
```

如果想更轻量，优先 Fastify。

如果想结构更规范，可以 NestJS。

本文档按“Node.js + TypeScript + Fastify + Prisma”设计。

### 3.3 数据库

开发阶段：

```text
SQLite + Prisma
```

上线阶段：

```text
PostgreSQL + Prisma
```

V0.0 先用 SQLite，方便快速启动。

### 3.4 模型调用

统一封装成：

```text
LLMClient
```

不要在业务代码里直接调用模型 API。

## 4. 项目目录结构

```text
novel-agent-v2/
  apps/
    web/
      app/
        page.tsx
        projects/
          [id]/
            page.tsx
      components/
        common/
        layout/
        project/
      lib/
        api.ts
        types.ts

    api/
      src/
        main.ts
        routes/
          project.routes.ts
          health.routes.ts
          log.routes.ts
        services/
          ProjectService.ts
          PromptService.ts
          LLMClient.ts
        repositories/
          ProjectRepository.ts
          AiGenerationLogRepository.ts
        prompts/
          index.ts
        utils/
          errors.ts
          logger.ts
          jsonParser.ts
          retry.ts
        types/
          project.ts
          ai.ts

  packages/
    shared/
      src/
        types/
          project.ts
          ai.ts
          status.ts

  prisma/
    schema.prisma
    seed.ts

  docs/
    README.md

  package.json
  pnpm-workspace.yaml
  .env.example
```

## 5. 环境变量设计

`.env.example`

```env
DATABASE_URL="file:./dev.db"

LLM_PROVIDER="mock"
LLM_MODEL="mock-model"

OPENAI_API_KEY=""
OPENAI_BASE_URL=""

APP_ENV="development"
LOG_LEVEL="debug"
```

说明：

- `LLM_PROVIDER=mock` 时不真实调用模型，返回固定结构，方便开发。
- 后续可支持 `openai`、`glm`、`deepseek`、`qwen` 等 provider。

## 6. 数据库模型 V0.0

V0.0 先实现 3 张表：

- `NovelProject`
- `AiGenerationLog`
- `ProjectConstraint`

### 6.1 NovelProject

```prisma
model NovelProject {
  id                String   @id @default(cuid())
  title             String?
  genre             String
  style             String
  lengthType        String
  userSeedPrompt    String?
  status            String   @default("INIT")
  currentStage      String   @default("INIT")
  selectedConceptId String?

  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  constraints       ProjectConstraint[]
  aiLogs            AiGenerationLog[]
}
```

### 6.2 ProjectConstraint

```prisma
model ProjectConstraint {
  id             String   @id @default(cuid())
  projectId      String
  constraintType String
  content        String
  source         String   @default("user")
  isActive       Boolean  @default(true)

  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  project        NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}
```

### 6.3 AiGenerationLog

```prisma
model AiGenerationLog {
  id           String   @id @default(cuid())
  projectId    String?
  stage        String
  prompt       String
  rawResponse  String?
  parsedResult Json?
  modelName    String?
  provider     String?
  success      Boolean  @default(false)
  errorMessage String?
  durationMs   Int?

  createdAt    DateTime @default(now())

  project      NovelProject? @relation(fields: [projectId], references: [id], onDelete: SetNull)

  @@index([projectId])
  @@index([stage])
}
```

## 7. 状态枚举

共享类型：

```ts
export enum ProjectStatus {
  INIT = "INIT",
  CONCEPT_GENERATING = "CONCEPT_GENERATING",
  CONCEPT_GENERATED = "CONCEPT_GENERATED",
  CONCEPT_SELECTED = "CONCEPT_SELECTED",
  SETTING_GENERATING = "SETTING_GENERATING",
  SETTING_GENERATED = "SETTING_GENERATED",
  CHARACTER_GENERATING = "CHARACTER_GENERATING",
  CHARACTER_GENERATED = "CHARACTER_GENERATED",
  OUTLINE_GENERATING = "OUTLINE_GENERATING",
  OUTLINE_GENERATED = "OUTLINE_GENERATED",
  CHAPTER_GENERATING = "CHAPTER_GENERATING",
  CHAPTER_GENERATED = "CHAPTER_GENERATED",
  CHAPTER_REVIEWING = "CHAPTER_REVIEWING",
  CHAPTER_REVIEWED = "CHAPTER_REVIEWED",
  CHAPTER_POLISHING = "CHAPTER_POLISHING",
  CHAPTER_POLISHED = "CHAPTER_POLISHED",
  READY_FOR_NEXT_CHAPTER = "READY_FOR_NEXT_CHAPTER",
  FAILED = "FAILED",
}
```

## 8. API 设计 V0.0

### 8.1 健康检查

```http
GET /api/health
```

响应：

```json
{
  "ok": true,
  "service": "novel-agent-api",
  "time": "2026-06-03T00:00:00.000Z"
}
```

### 8.2 创建项目

```http
POST /api/projects
```

请求：

```json
{
  "genre": "玄幻",
  "style": "热血爽文",
  "lengthType": "长篇",
  "userSeedPrompt": "被家族抛弃的少年觉醒上古龙魂"
}
```

响应：

```json
{
  "id": "project_id",
  "genre": "玄幻",
  "style": "热血爽文",
  "lengthType": "长篇",
  "userSeedPrompt": "被家族抛弃的少年觉醒上古龙魂",
  "status": "INIT",
  "currentStage": "INIT"
}
```

### 8.3 获取项目列表

```http
GET /api/projects
```

### 8.4 获取项目详情

```http
GET /api/projects/:id
```

### 8.5 更新项目

```http
PATCH /api/projects/:id
```

可更新字段：

- title
- genre
- style
- lengthType
- userSeedPrompt
- status
- currentStage

### 8.6 创建项目约束

```http
POST /api/projects/:id/constraints
```

请求：

```json
{
  "constraintType": "style",
  "content": "不要系统流"
}
```

### 8.7 查询项目约束

```http
GET /api/projects/:id/constraints
```

### 8.8 查询 AI 日志

```http
GET /api/projects/:id/logs
```

## 9. 后端模块详细设计

### 9.1 ProjectRepository

职责：

- 创建项目。
- 查询项目。
- 查询项目列表。
- 更新项目。
- 更新状态。
- 删除项目，后续版本再做。

方法：

```ts
class ProjectRepository {
  create(input: CreateProjectInput): Promise<NovelProject>
  findById(id: string): Promise<NovelProject | null>
  findMany(): Promise<NovelProject[]>
  update(id: string, input: UpdateProjectInput): Promise<NovelProject>
  updateStatus(id: string, status: string, currentStage?: string): Promise<NovelProject>
}
```

### 9.2 ProjectService

职责：

- 参数校验。
- 调用 Repository。
- 控制业务规则。
- 给上层 API 提供干净接口。

方法：

```ts
class ProjectService {
  createProject(input: CreateProjectInput): Promise<ProjectDto>
  getProject(id: string): Promise<ProjectDto>
  listProjects(): Promise<ProjectDto[]>
  updateProject(id: string, input: UpdateProjectInput): Promise<ProjectDto>
  updateProjectStatus(id: string, status: ProjectStatus): Promise<ProjectDto>
}
```

### 9.3 LLMClient

职责：

- 屏蔽模型供应商差异。
- 支持 mock 模式。
- 支持真实模型调用。
- 记录耗时。
- 返回原始文本。

接口：

```ts
interface LLMGenerateInput {
  stage: string
  prompt: string
  model?: string
  temperature?: number
}

interface LLMGenerateOutput {
  rawText: string
  modelName: string
  provider: string
  durationMs: number
}

class LLMClient {
  generate(input: LLMGenerateInput): Promise<LLMGenerateOutput>
}
```

### 9.4 PromptService

V0.0 先提供基础 prompt 获取能力。

```ts
class PromptService {
  getPromptTemplate(stage: string): string
  render(template: string, variables: Record<string, unknown>): string
}
```

### 9.5 AiGenerationLogRepository

职责：

- 创建成功日志。
- 创建失败日志。
- 查询项目日志。

方法：

```ts
class AiGenerationLogRepository {
  create(input: CreateAiLogInput): Promise<AiGenerationLog>
  findByProjectId(projectId: string): Promise<AiGenerationLog[]>
}
```

## 10. 前端页面 V0.0

### 10.1 首页

路径：

```text
/
```

内容：

- 项目创建表单。
- 字段：
  - genre
  - style
  - lengthType
  - userSeedPrompt
- 提交后跳转到项目详情页。

页面文案：

```text
你想写一本什么小说？
选择一个方向，AI 会帮你完成后续构思。
```

### 10.2 项目详情页

路径：

```text
/projects/:id
```

展示：

- 项目 ID。
- 题材。
- 风格。
- 篇幅。
- 灵感。
- 当前状态。
- 创建时间。
- 后续按钮占位：
  - 生成创意方案，V0.1 实现。

### 10.3 项目列表页，可选

路径：

```text
/projects
```

展示所有项目。

## 11. V0.0 开发任务拆解

### 任务 1：初始化 monorepo

验收：

- 可以执行 `pnpm install`。
- 可以启动 web。
- 可以启动 api。
- 代码无 TypeScript 报错。

### 任务 2：配置 Prisma

验收：

- `prisma/schema.prisma` 存在。
- 可以执行 migration。
- 数据库生成成功。

### 任务 3：实现项目 CRUD

验收：

- `POST /api/projects` 可创建项目。
- `GET /api/projects/:id` 可查询项目。
- `GET /api/projects` 可查询列表。
- `PATCH /api/projects/:id` 可更新项目。

### 任务 4：实现 LLMClient mock 模式

验收：

- `LLM_PROVIDER=mock` 时返回固定文本。
- 不依赖真实 API key。
- 调用日志可记录。

### 任务 5：实现 AI 日志表

验收：

- 可以写入成功日志。
- 可以写入失败日志。
- 可以按项目查询日志。

### 任务 6：实现首页和项目详情页

验收：

- 首页可以创建项目。
- 创建成功后跳转项目详情。
- 项目详情展示当前项目状态。

## 12. V0.0 验收清单

V0.0 完成时必须满足：

- [ ] 新项目目录结构清晰。
- [ ] 前后端可以独立启动。
- [ ] 数据库可以 migration。
- [ ] 可以创建小说项目。
- [ ] 可以查询小说项目。
- [ ] 可以更新小说项目状态。
- [ ] 有 LLMClient 封装。
- [ ] 有 Mock LLM 模式。
- [ ] 有 AI 生成日志表。
- [ ] 首页是极简创作入口。
- [ ] 没有旧项目复杂人工表单。


---

# V0.1 - V1.0 MVP 详细设计实现方案

## 1. 总体目标

从 V0.1 到 V1.0，目标是跑通小说主创 Agent 的 MVP 全链路：

```text
创建项目
  ↓
生成 3 个创意方案
  ↓
用户选择方案
  ↓
生成世界观
  ↓
生成人物卡
  ↓
生成前 30 章大纲
  ↓
生成第一章正文
  ↓
自检第一章
  ↓
润色第一章
  ↓
保存并展示全部结果
```

## 2. 版本总览

| 版本 | 目标 | 核心产物 |
|---|---|---|
| V0.1 | 创意方案生成 | ConceptGenerator、novel_concept 表、创意方案页 |
| V0.2 | 创意选择与约束 | 选择方案、项目状态推进、基础约束 |
| V0.3 | 世界观生成 | SettingGenerator、world_setting 表 |
| V0.4 | 人物生成 | CharacterGenerator、character_card 表 |
| V0.5 | 大纲生成 | OutlineGenerator、novel_outline 表、前 30 章大纲 |
| V0.6 | 第一章正文生成 | ChapterGenerator、novel_chapter 表 |
| V0.7 | 章节自检 | ReviewGenerator、chapter_review 表 |
| V0.8 | 章节润色 | PolishGenerator、polished_content |
| V0.9 | 全流程联调 | NovelOrchestrator、错误处理、重试 |
| V1.0 | MVP 发布 | UI 优化、验收、文档、基础测试 |

---

# V0.1 创意方案生成

## 目标

用户创建项目后，系统可以生成 3 个小说创意方案。

## 数据库新增表

### NovelConcept

```prisma
model NovelConcept {
  id                  String   @id @default(cuid())
  projectId           String
  title               String
  logline             String
  summary             String
  sellingPoint        String
  protagonistName     String?
  protagonistSetting  String?
  coreHook            String?
  goldenFinger        String?
  worldHighlight      String?
  mainConflict        String?
  rhythm              String?
  recommendedReason   String?
  rawResponse         String?

  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  project             NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}
```

同时在 `NovelProject` 中增加关系：

```prisma
concepts NovelConcept[]
```

## 后端新增模块

```text
ConceptGenerator
ConceptRepository
concept.routes.ts
```

## API

### 生成创意方案

```http
POST /api/projects/:id/concepts/generate
```

响应：

```json
{
  "projectId": "project_id",
  "concepts": [
    {
      "id": "concept_id",
      "title": "龙魂丹帝",
      "logline": "被逐少年觉醒上古龙魂，以丹道逆天改命。",
      "sellingPoint": "炼丹升级 + 家族复仇 + 宗门争霸"
    }
  ]
}
```

### 查询创意方案

```http
GET /api/projects/:id/concepts
```

## ConceptGenerator 输入

```ts
interface GenerateConceptInput {
  projectId: string
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
  constraints?: string[]
}
```

## ConceptGenerator 输出

```ts
interface ConceptOutput {
  concepts: Array<{
    title: string
    logline: string
    summary: string
    sellingPoint: string
    protagonist: {
      name: string
      identity: string
      coreTrait: string
    }
    coreHook: string
    goldenFinger: string
    worldHighlight: string
    mainConflict: string
    rhythm: string
    recommendedReason: string
  }>
}
```

## Prompt 要求

```text
你是资深网文主创策划。请根据用户输入生成 3 个小说创意方案。

要求：
1. 每个方案必须适合所选题材和风格。
2. 每个方案必须有明显商业网文卖点。
3. 每个方案之间差异要明显。
4. 不要让用户补充复杂设定。
5. 输出必须是合法 JSON。
```

## 前端页面

路径：

```text
/projects/:id/concepts
```

页面内容：

- 展示 3 个方案卡片。
- 每个卡片显示：
  - title
  - logline
  - sellingPoint
  - protagonist
  - goldenFinger
  - mainConflict
  - recommendedReason
- 按钮：
  - 使用这个方案
  - 重新生成
  - 返回首页

## 状态流转

```text
INIT → CONCEPT_GENERATING → CONCEPT_GENERATED
```

## 验收标准

- [ ] 创建项目后可以点击“生成创意方案”。
- [ ] 后端调用 ConceptGenerator。
- [ ] 成功生成 3 个方案。
- [ ] 方案保存到数据库。
- [ ] 前端能展示 3 个方案。
- [ ] AI 日志记录成功。
- [ ] 解析失败时有错误提示。

---

# V0.2 创意选择与约束系统基础版

## 目标

用户可以选择一个创意方案，系统保存选择结果，并进入下一阶段。

同时支持基础用户约束输入。

## API

### 选择创意方案

```http
POST /api/projects/:id/concepts/:conceptId/select
```

响应：

```json
{
  "projectId": "project_id",
  "selectedConceptId": "concept_id",
  "status": "CONCEPT_SELECTED"
}
```

### 新增约束

```http
POST /api/projects/:id/constraints
```

请求：

```json
{
  "constraintType": "style",
  "content": "不要系统流"
}
```

## 后端逻辑

选择方案时：

1. 校验 project 是否存在。
2. 校验 concept 是否属于该 project。
3. 更新 `NovelProject.selectedConceptId`。
4. 更新状态为 `CONCEPT_SELECTED`。
5. 返回项目。

## 前端

在创意方案卡片增加按钮：

```text
使用这个方案
```

增加快捷约束按钮：

```text
不要系统流
主角更狠一点
节奏更快
减少感情线
反派更强
```

用户点击后写入 `ProjectConstraint`。

## 验收标准

- [ ] 用户可以选择一个方案。
- [ ] 项目 selectedConceptId 正确保存。
- [ ] 项目状态变为 CONCEPT_SELECTED。
- [ ] 可以添加基础约束。
- [ ] 约束能在项目详情页查看。

---

# V0.3 世界观生成

## 目标

用户选择创意方案后，AI 自动生成世界观、力量体系、势力与规则。

## 数据库新增表

### WorldSetting

```prisma
model WorldSetting {
  id                 String   @id @default(cuid())
  projectId          String   @unique
  worldview          String
  powerSystem        String?
  cultivationLevels  Json?
  geography          Json?
  factions           Json?
  resources          Json?
  rules              Json?
  forbiddenRules     Json?
  conflictSource     String?
  rawResponse        String?

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
}
```

## API

```http
POST /api/projects/:id/settings/generate
GET /api/projects/:id/settings
```

## SettingGenerator 输入

- 项目基础信息。
- 已选创意方案。
- 用户约束。

## SettingGenerator 输出

```json
{
  "worldview": "这是一个丹道与武道并重的玄幻大陆……",
  "powerSystem": "武者以灵脉、丹田、龙魂为核心修炼……",
  "cultivationLevels": [
    {
      "name": "淬体境",
      "description": "打磨肉身，开启灵脉。"
    }
  ],
  "geography": [
    {
      "name": "青云郡",
      "description": "主角前期所在区域。"
    }
  ],
  "factions": [
    {
      "name": "林家",
      "type": "家族",
      "role": "主角前期压迫来源"
    }
  ],
  "resources": [
    {
      "name": "龙血丹",
      "effect": "增强气血，唤醒龙魂"
    }
  ],
  "rules": [
    "丹师需要灵魂力与异火配合才能炼制高阶丹药"
  ],
  "forbiddenRules": [
    "低阶武者不能越级吞服高阶丹药，否则经脉崩裂"
  ],
  "conflictSource": "龙族遗产复苏，引发宗门、家族、王朝争夺。"
}
```

## 状态流转

```text
CONCEPT_SELECTED → SETTING_GENERATING → SETTING_GENERATED
```

## 前端

在设定与大纲页展示世界观：

- 世界观概述。
- 力量体系。
- 修炼等级。
- 地图区域。
- 势力。
- 资源。
- 规则。
- 禁忌规则。

## 验收标准

- [ ] 已选择创意后可以生成世界观。
- [ ] 世界观保存到数据库。
- [ ] 结构化字段可展示。
- [ ] raw_response 保存。
- [ ] 项目状态更新为 SETTING_GENERATED。

---

# V0.4 人物生成

## 目标

基于已选创意和世界观，AI 自动生成人物卡。

## 数据库新增表

### CharacterCard

```prisma
model CharacterCard {
  id                       String   @id @default(cuid())
  projectId                String
  name                     String
  role                     String
  identity                 String?
  personality              String?
  goal                     String?
  motivation               String?
  secret                   String?
  ability                  String?
  weakness                 String?
  relationship             Json?
  growthArc                String?
  firstAppearanceChapter   Int?
  rawResponse              String?

  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  project                  NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([role])
}
```

## API

```http
POST /api/projects/:id/characters/generate
GET /api/projects/:id/characters
```

## CharacterGenerator 输出

至少生成：

- 主角。
- 核心反派。
- 前期反派。
- 重要配角。
- 导师或引路人。
- 竞争对手。
- 关键女性角色，可选。

输出示例：

```json
{
  "characters": [
    {
      "name": "林玄",
      "role": "protagonist",
      "identity": "被逐家族少主",
      "personality": "隐忍、狠决、重承诺",
      "goal": "夺回尊严，查清龙魂秘密",
      "motivation": "保护母亲遗物，向家族证明自己",
      "secret": "体内龙魂来自远古龙帝",
      "ability": "龙魂推演丹方，吞噬异火",
      "weakness": "前期经脉受损，不能长时间战斗",
      "relationship": [
        {
          "target": "林岳",
          "type": "仇敌",
          "description": "夺走主角少主之位的人"
        }
      ],
      "growthArc": "从隐忍求生到敢于布局，再到成为丹武双绝的领袖",
      "firstAppearanceChapter": 1
    }
  ]
}
```

## 状态流转

```text
SETTING_GENERATED → CHARACTER_GENERATING → CHARACTER_GENERATED
```

## 验收标准

- [ ] 能生成不少于 6 个人物。
- [ ] 人物保存到数据库。
- [ ] 人物角色清晰。
- [ ] 主角成长线明确。
- [ ] 人物关系可展示。
- [ ] 项目状态更新为 CHARACTER_GENERATED。

---

# V0.5 大纲生成

## 目标

AI 自动生成前 30 章大纲。

## 数据库新增表

### NovelOutline

```prisma
model NovelOutline {
  id                 String   @id @default(cuid())
  projectId          String
  volumeNo           Int      @default(1)
  chapterNo          Int
  chapterTitle       String
  chapterGoal        String?
  mainEvent          String?
  conflict           String?
  characterChange    String?
  foreshadowing      String?
  hook               String?
  expectedWordCount  Int?
  rawResponse        String?

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@unique([projectId, chapterNo])
}
```

## API

```http
POST /api/projects/:id/outlines/generate
GET /api/projects/:id/outlines
PATCH /api/projects/:id/outlines/:outlineId
```

## OutlineGenerator 输入

- 项目基础信息。
- 已选创意。
- 世界观。
- 人物卡。
- 用户约束。
- 目标章节数：默认 30。

## 输出格式

```json
{
  "outlines": [
    {
      "volumeNo": 1,
      "chapterNo": 1,
      "chapterTitle": "废少受辱，龙魂初醒",
      "chapterGoal": "交代主角处境，制造压迫感，并完成金手指觉醒",
      "mainEvent": "主角被家族当众羞辱，祖祠中觉醒龙魂",
      "conflict": "家族少主之争，主角被逼交出母亲遗物",
      "characterChange": "主角从忍耐转向主动反击",
      "foreshadowing": "龙魂提到主角母亲并非普通人",
      "hook": "龙魂苏醒后说：他们夺走的，只是你真正血脉觉醒前的枷锁。",
      "expectedWordCount": 2500
    }
  ]
}
```

## 状态流转

```text
CHARACTER_GENERATED → OUTLINE_GENERATING → OUTLINE_GENERATED
```

## 前端

设定与大纲页展示：

- 世界观。
- 人物卡。
- 前 30 章大纲列表。
- 支持展开章节详情。
- 支持编辑单章大纲。
- 按钮：确认并生成第一章。

## 验收标准

- [ ] 能生成 30 章大纲。
- [ ] 每章有标题、目标、事件、冲突、钩子。
- [ ] 大纲保存到数据库。
- [ ] 前端可展示。
- [ ] 可以编辑单章大纲。
- [ ] 项目状态更新为 OUTLINE_GENERATED。

---

# V0.6 第一章正文生成

## 目标

根据第一章大纲生成第一章正文。

## 数据库新增表

### NovelChapter

```prisma
model NovelChapter {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  title           String
  outlineId       String?
  content         String
  polishedContent String?
  finalContent    String?
  status          String   @default("DRAFT")
  wordCount       Int?
  rawResponse     String?

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@unique([projectId, chapterNo])
}
```

## API

```http
POST /api/projects/:id/chapters/generate
GET /api/projects/:id/chapters
GET /api/projects/:id/chapters/:chapterNo
PATCH /api/projects/:id/chapters/:chapterNo
```

生成请求：

```json
{
  "chapterNo": 1
}
```

## ChapterGenerator 输入

```text
项目基础信息
已选创意
世界观摘要
人物卡摘要
当前章节大纲
用户约束
目标字数
写作风格
```

## 输出格式

```json
{
  "chapterNo": 1,
  "title": "废少受辱，龙魂初醒",
  "content": "正文内容……",
  "wordCount": 2500
}
```

## 状态流转

```text
OUTLINE_GENERATED → CHAPTER_GENERATING → CHAPTER_GENERATED
```

## 前端

章节页展示：

- 章节标题。
- 正文。
- 字数。
- 按钮：
  - 自检本章。
  - 重新生成本章。
  - 返回大纲。

## 验收标准

- [ ] 能读取第一章大纲。
- [ ] 能组装完整上下文。
- [ ] 能生成第一章正文。
- [ ] 正文保存到数据库。
- [ ] 前端可展示。
- [ ] 项目状态更新为 CHAPTER_GENERATED。

---

# V0.7 章节自检

## 目标

AI 自动检查第一章质量，输出结构化自检结果。

## 数据库新增表

### ChapterReview

```prisma
model ChapterReview {
  id                    String   @id @default(cuid())
  projectId             String
  chapterId             String

  characterConsistency  Json?
  worldConsistency      Json?
  plotLogic             Json?
  rhythm                Json?
  conflictStrength      Json?
  sellingPointScore     Json?
  foreshadowing         Json?
  endingHook            Json?

  problems              Json?
  suggestions           Json?
  overallScore          Int?
  rawResponse           String?

  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  project               NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
}
```

## API

```http
POST /api/projects/:id/chapters/:chapterNo/review
```

## ReviewGenerator 输入

- 章节正文。
- 当前章节大纲。
- 世界观规则。
- 人物卡。
- 用户约束。

## 输出格式

```json
{
  "overallScore": 82,
  "checks": {
    "characterConsistency": {
      "score": 85,
      "problem": "主角隐忍性格基本一致，但反击略显突然。",
      "suggestion": "增加主角提前观察敌人弱点的细节。"
    },
    "worldConsistency": {
      "score": 90,
      "problem": "修炼等级未冲突。",
      "suggestion": "可以补充一处丹道规则。"
    },
    "plotLogic": {
      "score": 78,
      "problem": "反派挑衅动机略单薄。",
      "suggestion": "补充反派担心主角恢复天赋的心理。"
    },
    "rhythm": {
      "score": 80,
      "problem": "中段铺垫稍长。",
      "suggestion": "压缩环境描写，提前进入冲突。"
    },
    "endingHook": {
      "score": 88,
      "problem": "结尾钩子有效。",
      "suggestion": "可以让龙魂说出更强的信息差台词。"
    }
  },
  "rewriteFocus": [
    "强化主角反击前的观察",
    "增加反派动机",
    "压缩中段铺垫",
    "增强结尾钩子"
  ]
}
```

## 状态流转

```text
CHAPTER_GENERATED → CHAPTER_REVIEWING → CHAPTER_REVIEWED
```

## 前端

在章节页增加自检结果区域：

- 总分。
- 各维度评分。
- 问题列表。
- 优化建议。
- 按钮：根据自检润色。

## 验收标准

- [ ] 能对第一章执行自检。
- [ ] 自检结果保存到数据库。
- [ ] 前端能展示评分和建议。
- [ ] 项目状态更新为 CHAPTER_REVIEWED。

---

# V0.8 章节润色

## 目标

根据自检结果，AI 自动生成优化版章节。

## API

```http
POST /api/projects/:id/chapters/:chapterNo/polish
```

## PolishGenerator 输入

- 原章节正文。
- 自检结果。
- rewriteFocus。
- 世界观。
- 人物卡。
- 用户约束。
- 风格要求。

## 输出格式

```json
{
  "chapterNo": 1,
  "title": "废少受辱，龙魂初醒",
  "polishedContent": "优化后的正文……",
  "improvements": [
    "增强了反派动机",
    "压缩了中段铺垫",
    "强化了结尾钩子"
  ],
  "wordCount": 2700
}
```

## 状态流转

```text
CHAPTER_REVIEWED → CHAPTER_POLISHING → CHAPTER_POLISHED
```

## 数据保存

写入 `NovelChapter.polishedContent`。

如果用户点击“接受优化版”，写入：

```text
NovelChapter.finalContent = polishedContent
NovelChapter.status = FINAL
```

## 前端

章节页展示：

- 原文。
- 自检建议。
- 优化版。
- 改进说明。
- 按钮：
  - 接受优化版。
  - 继续修改。
  - 重新润色。
  - 继续下一章。

## 验收标准

- [ ] 能根据自检结果生成优化版。
- [ ] 优化版保存到数据库。
- [ ] 用户可接受优化版。
- [ ] 项目状态更新为 CHAPTER_POLISHED。

---

# V0.9 全流程联调

## 目标

将 V0.1-V0.8 的功能串联为完整流程。

## 新增模块

### NovelOrchestrator

职责：

- 控制阶段流转。
- 判断下一步能否执行。
- 自动串联生成。
- 统一错误处理。
- 记录失败状态。

核心方法：

```ts
class NovelOrchestrator {
  generateConcepts(projectId: string): Promise<void>
  selectConcept(projectId: string, conceptId: string): Promise<void>
  generateSettingsAndCharacters(projectId: string): Promise<void>
  generateOutline(projectId: string): Promise<void>
  generateChapter(projectId: string, chapterNo: number): Promise<void>
  reviewChapter(projectId: string, chapterNo: number): Promise<void>
  polishChapter(projectId: string, chapterNo: number): Promise<void>
  runMvpFlow(projectId: string): Promise<void>
}
```

## 推荐不要自动一键跑完全流程

V1.0 前端可以保留分步按钮：

1. 生成创意。
2. 选择方案。
3. 生成设定和人物。
4. 生成大纲。
5. 生成第一章。
6. 自检。
7. 润色。

这样更方便调试。

后续再做“一键生成完整方案”。

## 错误处理

每一步失败时：

- 项目状态设为 `FAILED`。
- 保存错误日志。
- 前端显示失败原因。
- 允许用户重试当前步骤。

## 验收标准

- [ ] 从首页开始能完整走完 MVP 流程。
- [ ] 每一步状态正确变化。
- [ ] 每一步失败可重试。
- [ ] AI 日志完整。
- [ ] 页面跳转顺畅。
- [ ] 数据能在刷新后恢复。

---

# V1.0 MVP 发布版

## 目标

将系统打磨到可以作为第一版可用产品。

## V1.0 必须完成

### 产品能力

- 极简创作入口。
- 创意方案生成。
- 创意选择。
- 世界观生成。
- 人物生成。
- 大纲生成。
- 第一章生成。
- 章节自检。
- 章节润色。
- 项目保存。
- 项目恢复。
- 生成日志。
- 基础错误处理。

### 前端体验

- 首页清晰。
- 生成中有 loading。
- 失败有错误提示。
- 结果展示结构清晰。
- 可重新生成。
- 不展示复杂表单。
- 默认流程不需要用户理解技术细节。

### 后端质量

- 所有 API 有参数校验。
- 所有生成器有日志。
- 解析失败有重试。
- 关键字段入库。
- 状态机不乱跳。
- 类型定义统一。

## V1.0 最终验收用例

### 用例 1：玄幻爽文

输入：

```text
题材：玄幻
风格：热血爽文
篇幅：长篇
灵感：一个被家族抛弃的少年觉醒上古龙魂
```

系统应完成：

- 生成 3 个创意方案。
- 选择一个方案。
- 生成世界观。
- 生成人物卡。
- 生成 30 章大纲。
- 生成第一章。
- 自检第一章。
- 润色第一章。

### 用例 2：都市异能

输入：

```text
题材：都市
风格：轻松爽文
篇幅：中篇
灵感：外卖员意外获得读取谎言的能力
```

系统应完成同样流程。

### 用例 3：用户约束

用户添加：

```text
不要系统流
主角更狠一点
节奏快一点
```

系统后续生成必须体现这些约束。

## V1.0 发布标准

- [ ] MVP 主链路可完整运行。
- [ ] 至少 3 个题材测试通过。
- [ ] 生成失败可重试。
- [ ] 数据刷新后不丢失。
- [ ] 页面无明显复杂表单。
- [ ] 旧项目逻辑未混入新主流程。
- [ ] README 和开发文档完整。


---

# Codex 开发任务与提示词

## 1. 总体开发提示词

```text
当前需要重新开发小说主创 Agent V2。旧项目只作为参考，不要继承旧的复杂人工填写流程。

产品目标：
开发一个“AI 为主、人工为辅”的小说创作系统。用户只需要选择题材、风格、篇幅，并可选输入一句灵感；AI 自动生成创意方案、世界观、人物设定、章节大纲、第一章正文、自检结果和润色版正文。

请按照文档实现：
1. 先完成 V0.0 基础骨架。
2. 再按 V0.1-V1.0 逐步实现 MVP 闭环。
3. 默认交互必须极简，不要复杂表单。
4. 所有 AI 关键产物必须结构化保存。
5. 所有模型调用必须通过 LLMClient。
6. 所有 AI 生成必须记录 ai_generation_log。
7. 每一步都要有项目状态流转。
8. 输出代码前先检查目录结构、数据模型和 API 是否符合设计文档。
```

---

# 2. V0.0 开发提示词

```text
请实现小说主创 Agent V2 的 V0.0 基础骨架。

要求：
1. 创建 monorepo 目录结构：
   - apps/web
   - apps/api
   - packages/shared
   - prisma
   - docs
2. 前端使用 Next.js + React + TypeScript。
3. 后端使用 Node.js + TypeScript + Fastify。
4. 数据库使用 Prisma + SQLite。
5. 实现 NovelProject、ProjectConstraint、AiGenerationLog 三张表。
6. 实现项目 CRUD API：
   - POST /api/projects
   - GET /api/projects
   - GET /api/projects/:id
   - PATCH /api/projects/:id
7. 实现约束 API：
   - POST /api/projects/:id/constraints
   - GET /api/projects/:id/constraints
8. 实现 AI 日志 API：
   - GET /api/projects/:id/logs
9. 实现 LLMClient，支持 mock provider。
10. 实现 PromptService。
11. 实现首页极简创作入口。
12. 实现项目详情页。
13. 不要实现旧项目复杂表单。
14. 代码要有清晰的 service、repository、routes 分层。
15. 所有接口要有基础参数校验和错误处理。
```

---

# 3. V0.1 创意方案生成提示词

```text
请在 V0.0 基础上实现 V0.1：创意方案生成。

要求：
1. 新增 NovelConcept 数据表。
2. 新增 ConceptRepository。
3. 新增 ConceptGenerator。
4. 新增 concept.routes.ts。
5. 实现 API：
   - POST /api/projects/:id/concepts/generate
   - GET /api/projects/:id/concepts
6. ConceptGenerator 读取项目 genre、style、lengthType、userSeedPrompt 和 active constraints。
7. 通过 PromptService 渲染创意生成 prompt。
8. 通过 LLMClient 调用模型。
9. 要求 AI 返回合法 JSON。
10. 解析后保存 3 个创意方案。
11. raw_response 和解析结果都要保存到 ai_generation_log。
12. 前端新增 /projects/:id/concepts 页面。
13. 页面展示 3 个方案卡片。
14. 项目状态按 INIT → CONCEPT_GENERATING → CONCEPT_GENERATED 流转。
15. 支持重新生成，重新生成时可以清空旧方案或标记旧方案废弃。
```

---

# 4. V0.2 创意选择与约束提示词

```text
请实现 V0.2：创意选择与约束系统基础版。

要求：
1. 实现 POST /api/projects/:id/concepts/:conceptId/select。
2. 校验 concept 属于 project。
3. 保存 selectedConceptId。
4. 项目状态更新为 CONCEPT_SELECTED。
5. 在创意方案页给每个方案增加“使用这个方案”按钮。
6. 增加常用约束快捷按钮：
   - 不要系统流
   - 主角更狠一点
   - 节奏更快
   - 减少感情线
   - 反派更有压迫感
7. 用户点击约束后写入 ProjectConstraint。
8. 项目详情页可以展示 active constraints。
```

---

# 5. V0.3 世界观生成提示词

```text
请实现 V0.3：世界观设定生成。

要求：
1. 新增 WorldSetting 数据表。
2. 新增 SettingRepository。
3. 新增 SettingGenerator。
4. 实现 API：
   - POST /api/projects/:id/settings/generate
   - GET /api/projects/:id/settings
5. SettingGenerator 读取：
   - 项目基础信息
   - selected concept
   - active constraints
6. AI 输出必须包含：
   - worldview
   - powerSystem
   - cultivationLevels
   - geography
   - factions
   - resources
   - rules
   - forbiddenRules
   - conflictSource
7. 保存结构化结果和 raw_response。
8. 项目状态按 CONCEPT_SELECTED → SETTING_GENERATING → SETTING_GENERATED 流转。
9. 前端设定与大纲页展示世界观设定。
```

---

# 6. V0.4 人物生成提示词

```text
请实现 V0.4：人物卡生成。

要求：
1. 新增 CharacterCard 数据表。
2. 新增 CharacterRepository。
3. 新增 CharacterGenerator。
4. 实现 API：
   - POST /api/projects/:id/characters/generate
   - GET /api/projects/:id/characters
5. CharacterGenerator 读取：
   - 项目基础信息
   - selected concept
   - world setting
   - active constraints
6. 至少生成：
   - 主角
   - 核心反派
   - 前期反派
   - 重要配角
   - 导师或引路人
   - 竞争对手
7. 每个人物包含：
   - name
   - role
   - identity
   - personality
   - goal
   - motivation
   - secret
   - ability
   - weakness
   - relationship
   - growthArc
   - firstAppearanceChapter
8. 保存结构化结果和 raw_response。
9. 项目状态按 SETTING_GENERATED → CHARACTER_GENERATING → CHARACTER_GENERATED 流转。
10. 前端展示人物卡。
```

---

# 7. V0.5 大纲生成提示词

```text
请实现 V0.5：前 30 章大纲生成。

要求：
1. 新增 NovelOutline 数据表。
2. 新增 OutlineRepository。
3. 新增 OutlineGenerator。
4. 实现 API：
   - POST /api/projects/:id/outlines/generate
   - GET /api/projects/:id/outlines
   - PATCH /api/projects/:id/outlines/:outlineId
5. OutlineGenerator 读取：
   - 项目基础信息
   - selected concept
   - world setting
   - character cards
   - active constraints
6. 默认生成前 30 章大纲。
7. 每章包含：
   - volumeNo
   - chapterNo
   - chapterTitle
   - chapterGoal
   - mainEvent
   - conflict
   - characterChange
   - foreshadowing
   - hook
   - expectedWordCount
8. 保存结构化结果和 raw_response。
9. 项目状态按 CHARACTER_GENERATED → OUTLINE_GENERATING → OUTLINE_GENERATED 流转。
10. 前端可展示和编辑单章大纲。
```

---

# 8. V0.6 第一章正文生成提示词

```text
请实现 V0.6：第一章正文生成。

要求：
1. 新增 NovelChapter 数据表。
2. 新增 ChapterRepository。
3. 新增 ChapterGenerator。
4. 实现 API：
   - POST /api/projects/:id/chapters/generate
   - GET /api/projects/:id/chapters
   - GET /api/projects/:id/chapters/:chapterNo
   - PATCH /api/projects/:id/chapters/:chapterNo
5. ChapterGenerator 读取：
   - 项目基础信息
   - selected concept
   - world setting
   - character cards
   - 当前章节 outline
   - active constraints
6. 默认先生成第 1 章。
7. 输出包含：
   - chapterNo
   - title
   - content
   - wordCount
8. 保存正文和 raw_response。
9. 项目状态按 OUTLINE_GENERATED → CHAPTER_GENERATING → CHAPTER_GENERATED 流转。
10. 前端章节页展示正文。
```

---

# 9. V0.7 自检提示词

```text
请实现 V0.7：章节自检。

要求：
1. 新增 ChapterReview 数据表。
2. 新增 ReviewRepository。
3. 新增 ReviewGenerator。
4. 实现 API：
   - POST /api/projects/:id/chapters/:chapterNo/review
5. ReviewGenerator 读取：
   - 章节正文
   - 当前章节大纲
   - world setting
   - character cards
   - active constraints
6. 自检维度：
   - characterConsistency
   - worldConsistency
   - plotLogic
   - rhythm
   - conflictStrength
   - sellingPointScore
   - foreshadowing
   - endingHook
7. 输出 overallScore、problems、suggestions、rewriteFocus。
8. 保存自检结果和 raw_response。
9. 项目状态按 CHAPTER_GENERATED → CHAPTER_REVIEWING → CHAPTER_REVIEWED 流转。
10. 前端章节页展示评分和建议。
```

---

# 10. V0.8 润色提示词

```text
请实现 V0.8：章节润色优化。

要求：
1. 新增 PolishGenerator。
2. 实现 API：
   - POST /api/projects/:id/chapters/:chapterNo/polish
3. PolishGenerator 读取：
   - 原章节正文
   - chapter review
   - rewriteFocus
   - world setting
   - character cards
   - active constraints
4. 输出：
   - polishedContent
   - improvements
   - wordCount
5. 写入 NovelChapter.polishedContent。
6. 支持用户接受优化版：
   - finalContent = polishedContent
   - status = FINAL
7. 项目状态按 CHAPTER_REVIEWED → CHAPTER_POLISHING → CHAPTER_POLISHED 流转。
8. 前端展示原文、自检建议、优化版正文。
```

---

# 11. V0.9 联调提示词

```text
请实现 V0.9：MVP 全流程联调。

要求：
1. 实现 NovelOrchestrator。
2. 将创意、选择、设定、人物、大纲、章节、自检、润色串联起来。
3. 每一步执行前校验当前项目状态。
4. 每一步失败时：
   - 写入 ai_generation_log
   - 项目状态设为 FAILED
   - 返回明确错误信息
5. 支持用户在失败后重试当前步骤。
6. 前端页面之间跳转顺畅。
7. 刷新页面后数据不丢失。
8. 不做一键全自动生成，先保留分步按钮，方便调试。
```

---

# 12. V1.0 发布整理提示词

```text
请完成 V1.0 MVP 发布整理。

要求：
1. 检查所有页面：
   - 首页
   - 创意方案页
   - 设定与大纲页
   - 章节页
   - 项目详情页
2. 检查所有 API 参数校验。
3. 检查所有生成器都通过 LLMClient 调用。
4. 检查所有 AI 生成都记录 ai_generation_log。
5. 检查所有关键结果都保存数据库。
6. 增加 loading、错误提示、重试按钮。
7. 增加 README 启动说明。
8. 增加基础测试用例。
9. 使用以下 3 个样例项目验收：
   - 玄幻 / 热血爽文 / 长篇 / 废柴少年觉醒上古龙魂
   - 都市 / 轻松爽文 / 中篇 / 外卖员获得读取谎言能力
   - 末世 / 黑暗成长 / 长篇 / 普通人获得预知梦
10. 确保默认界面没有复杂人工表单。
```

---

# 13. AI 生成 Prompt 模板

## 13.1 创意生成 Prompt

```text
你是资深网文主创策划，擅长根据极少输入构思商业化小说方案。

用户输入：
- 题材：{{genre}}
- 风格：{{style}}
- 篇幅：{{lengthType}}
- 灵感：{{userSeedPrompt}}
- 用户约束：{{constraints}}

请生成 3 个差异明显的小说创意方案。

要求：
1. 每个方案必须有强卖点。
2. 每个方案必须适合所选题材和风格。
3. 每个方案要具备可扩展成长篇小说的潜力。
4. 不要要求用户继续补充设定。
5. 不要生成过于平淡的设定。
6. 输出必须是合法 JSON，不要输出 Markdown。

JSON 格式：
{
  "concepts": [
    {
      "title": "书名",
      "logline": "一句话卖点",
      "summary": "故事简介",
      "sellingPoint": "核心卖点",
      "protagonist": {
        "name": "主角姓名",
        "identity": "主角身份",
        "coreTrait": "核心性格"
      },
      "coreHook": "核心钩子",
      "goldenFinger": "金手指或核心能力",
      "worldHighlight": "世界观亮点",
      "mainConflict": "主线冲突",
      "rhythm": "前 30 章节奏设计",
      "recommendedReason": "推荐理由"
    }
  ]
}
```

## 13.2 世界观生成 Prompt

```text
你是小说世界观架构师。请基于已选创意方案，自动生成完整世界观设定。

项目：
- 题材：{{genre}}
- 风格：{{style}}
- 篇幅：{{lengthType}}

已选创意：
{{selectedConcept}}

用户约束：
{{constraints}}

请输出合法 JSON：

{
  "worldview": "世界观概述",
  "powerSystem": "力量体系说明",
  "cultivationLevels": [
    {"name": "等级名称", "description": "说明"}
  ],
  "geography": [
    {"name": "区域名称", "description": "说明", "storyRole": "剧情作用"}
  ],
  "factions": [
    {"name": "势力名称", "type": "类型", "role": "剧情作用", "conflictWith": "冲突对象"}
  ],
  "resources": [
    {"name": "资源名称", "effect": "作用", "rarity": "稀有度"}
  ],
  "rules": ["世界运行规则"],
  "forbiddenRules": ["禁忌规则"],
  "conflictSource": "核心冲突来源"
}
```

## 13.3 人物生成 Prompt

```text
你是小说人物设定师。请基于项目、已选创意和世界观，生成人物卡。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

用户约束：
{{constraints}}

至少生成：
1. 主角
2. 核心反派
3. 前期反派
4. 重要配角
5. 导师或引路人
6. 竞争对手

输出合法 JSON：

{
  "characters": [
    {
      "name": "姓名",
      "role": "protagonist / antagonist / supporting / mentor / rival",
      "identity": "身份",
      "personality": "性格",
      "goal": "目标",
      "motivation": "动机",
      "secret": "秘密",
      "ability": "能力",
      "weakness": "弱点",
      "relationship": [
        {"target": "人物名", "type": "关系类型", "description": "关系说明"}
      ],
      "growthArc": "成长线",
      "firstAppearanceChapter": 1
    }
  ]
}
```

## 13.4 大纲生成 Prompt

```text
你是商业网文大纲策划。请基于项目、创意、世界观、人物卡，生成前 30 章大纲。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：
{{constraints}}

要求：
1. 生成前 30 章。
2. 每章都要有冲突。
3. 每章结尾尽量有钩子。
4. 前 3 章必须完成开篇吸引、压迫、觉醒或关键转折。
5. 前 10 章必须形成明确爽点。
6. 不要平铺直叙。
7. 输出合法 JSON。

{
  "outlines": [
    {
      "volumeNo": 1,
      "chapterNo": 1,
      "chapterTitle": "章节标题",
      "chapterGoal": "章节目标",
      "mainEvent": "主要事件",
      "conflict": "核心冲突",
      "characterChange": "人物变化",
      "foreshadowing": "伏笔",
      "hook": "结尾钩子",
      "expectedWordCount": 2500
    }
  ]
}
```

## 13.5 章节生成 Prompt

```text
你是成熟网文作者。请根据以下上下文生成当前章节正文。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观摘要：
{{worldSettingSummary}}

人物卡摘要：
{{characterSummary}}

当前章节大纲：
{{currentOutline}}

用户约束：
{{constraints}}

写作要求：
1. 按当前章节目标推进剧情。
2. 不要违背世界观和人物设定。
3. 冲突要清晰。
4. 节奏要符合商业网文。
5. 结尾要有钩子。
6. 不要输出解释，只输出合法 JSON。

{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "content": "章节正文",
  "wordCount": 2500
}
```

## 13.6 自检 Prompt

```text
你是小说审稿编辑。请对当前章节进行自检。

章节正文：
{{chapterContent}}

当前章节大纲：
{{currentOutline}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：
{{constraints}}

请从以下维度评分并指出问题：
1. 人设一致性
2. 世界观一致性
3. 剧情逻辑
4. 节奏
5. 冲突强度
6. 爽点密度
7. 伏笔
8. 结尾钩子

输出合法 JSON：

{
  "overallScore": 80,
  "checks": {
    "characterConsistency": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "worldConsistency": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "plotLogic": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "rhythm": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "conflictStrength": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "sellingPointScore": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "foreshadowing": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "endingHook": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    }
  },
  "problems": ["主要问题"],
  "suggestions": ["修改建议"],
  "rewriteFocus": ["润色重点"]
}
```

## 13.7 润色 Prompt

```text
你是小说修订编辑。请根据自检结果，优化当前章节正文。

原章节正文：
{{chapterContent}}

自检结果：
{{reviewResult}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：
{{constraints}}

要求：
1. 保留原章节核心剧情。
2. 修复自检指出的问题。
3. 强化冲突和节奏。
4. 强化人物动机。
5. 强化结尾钩子。
6. 不要违背设定。
7. 输出合法 JSON。

{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "polishedContent": "优化后的正文",
  "improvements": ["优化点"],
  "wordCount": 2700
}
```


---

# 数据库与 API 设计

## 1. Prisma Schema 完整建议版

```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model NovelProject {
  id                String   @id @default(cuid())
  title             String?
  genre             String
  style             String
  lengthType        String
  userSeedPrompt    String?
  status            String   @default("INIT")
  currentStage      String   @default("INIT")
  selectedConceptId String?

  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  concepts          NovelConcept[]
  worldSetting      WorldSetting?
  characters        CharacterCard[]
  outlines          NovelOutline[]
  chapters          NovelChapter[]
  constraints       ProjectConstraint[]
  aiLogs            AiGenerationLog[]
  reviews           ChapterReview[]
}

model NovelConcept {
  id                  String   @id @default(cuid())
  projectId           String
  title               String
  logline             String
  summary             String
  sellingPoint        String
  protagonistName     String?
  protagonistSetting  String?
  coreHook            String?
  goldenFinger        String?
  worldHighlight      String?
  mainConflict        String?
  rhythm              String?
  recommendedReason   String?
  rawResponse         String?

  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  project             NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}

model WorldSetting {
  id                 String   @id @default(cuid())
  projectId          String   @unique
  worldview          String
  powerSystem        String?
  cultivationLevels  Json?
  geography          Json?
  factions           Json?
  resources          Json?
  rules              Json?
  forbiddenRules     Json?
  conflictSource     String?
  rawResponse        String?

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
}

model CharacterCard {
  id                       String   @id @default(cuid())
  projectId                String
  name                     String
  role                     String
  identity                 String?
  personality              String?
  goal                     String?
  motivation               String?
  secret                   String?
  ability                  String?
  weakness                 String?
  relationship             Json?
  growthArc                String?
  firstAppearanceChapter   Int?
  rawResponse              String?

  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  project                  NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([role])
}

model NovelOutline {
  id                 String   @id @default(cuid())
  projectId          String
  volumeNo           Int      @default(1)
  chapterNo          Int
  chapterTitle       String
  chapterGoal        String?
  mainEvent          String?
  conflict           String?
  characterChange    String?
  foreshadowing      String?
  hook               String?
  expectedWordCount  Int?
  rawResponse        String?

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@unique([projectId, chapterNo])
}

model NovelChapter {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  title           String
  outlineId       String?
  content         String
  polishedContent String?
  finalContent    String?
  status          String   @default("DRAFT")
  wordCount       Int?
  rawResponse     String?

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  reviews         ChapterReview[]

  @@index([projectId])
  @@unique([projectId, chapterNo])
}

model ChapterReview {
  id                    String   @id @default(cuid())
  projectId             String
  chapterId             String

  characterConsistency  Json?
  worldConsistency      Json?
  plotLogic             Json?
  rhythm                Json?
  conflictStrength      Json?
  sellingPointScore     Json?
  foreshadowing         Json?
  endingHook            Json?

  problems              Json?
  suggestions           Json?
  rewriteFocus          Json?
  overallScore          Int?
  rawResponse           String?

  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  project               NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  chapter               NovelChapter @relation(fields: [chapterId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([chapterId])
}

model ProjectConstraint {
  id             String   @id @default(cuid())
  projectId      String
  constraintType String
  content        String
  source         String   @default("user")
  isActive       Boolean  @default(true)

  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  project        NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}

model AiGenerationLog {
  id           String   @id @default(cuid())
  projectId    String?
  stage        String
  prompt       String
  rawResponse  String?
  parsedResult Json?
  modelName    String?
  provider     String?
  success      Boolean  @default(false)
  errorMessage String?
  durationMs   Int?

  createdAt    DateTime @default(now())

  project      NovelProject? @relation(fields: [projectId], references: [id], onDelete: SetNull)

  @@index([projectId])
  @@index([stage])
}
```

## 2. API 路由总览

### 2.1 Health

```http
GET /api/health
```

### 2.2 Project

```http
POST /api/projects
GET /api/projects
GET /api/projects/:id
PATCH /api/projects/:id
```

### 2.3 Concept

```http
POST /api/projects/:id/concepts/generate
GET /api/projects/:id/concepts
POST /api/projects/:id/concepts/:conceptId/select
```

### 2.4 Setting

```http
POST /api/projects/:id/settings/generate
GET /api/projects/:id/settings
```

### 2.5 Character

```http
POST /api/projects/:id/characters/generate
GET /api/projects/:id/characters
```

### 2.6 Outline

```http
POST /api/projects/:id/outlines/generate
GET /api/projects/:id/outlines
PATCH /api/projects/:id/outlines/:outlineId
```

### 2.7 Chapter

```http
POST /api/projects/:id/chapters/generate
GET /api/projects/:id/chapters
GET /api/projects/:id/chapters/:chapterNo
PATCH /api/projects/:id/chapters/:chapterNo
```

### 2.8 Review

```http
POST /api/projects/:id/chapters/:chapterNo/review
```

### 2.9 Polish

```http
POST /api/projects/:id/chapters/:chapterNo/polish
```

### 2.10 Constraint

```http
POST /api/projects/:id/constraints
GET /api/projects/:id/constraints
PATCH /api/projects/:id/constraints/:constraintId
DELETE /api/projects/:id/constraints/:constraintId
```

### 2.11 Logs

```http
GET /api/projects/:id/logs
```

## 3. API 响应规范

### 3.1 成功响应

```json
{
  "success": true,
  "data": {}
}
```

### 3.2 失败响应

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "genre is required",
    "details": {}
  }
}
```

## 4. 错误码建议

| 错误码 | 含义 |
|---|---|
| VALIDATION_ERROR | 参数校验失败 |
| PROJECT_NOT_FOUND | 项目不存在 |
| CONCEPT_NOT_FOUND | 创意方案不存在 |
| INVALID_PROJECT_STATE | 当前状态不允许执行该操作 |
| LLM_CALL_FAILED | 模型调用失败 |
| LLM_JSON_PARSE_FAILED | AI JSON 解析失败 |
| DATABASE_ERROR | 数据库错误 |
| UNKNOWN_ERROR | 未知错误 |

## 5. 状态流转校验

| API | 允许前置状态 | 成功后状态 |
|---|---|---|
| generate concepts | INIT / FAILED | CONCEPT_GENERATED |
| select concept | CONCEPT_GENERATED | CONCEPT_SELECTED |
| generate settings | CONCEPT_SELECTED | SETTING_GENERATED |
| generate characters | SETTING_GENERATED | CHARACTER_GENERATED |
| generate outlines | CHARACTER_GENERATED | OUTLINE_GENERATED |
| generate chapter | OUTLINE_GENERATED / READY_FOR_NEXT_CHAPTER | CHAPTER_GENERATED |
| review chapter | CHAPTER_GENERATED | CHAPTER_REVIEWED |
| polish chapter | CHAPTER_REVIEWED | CHAPTER_POLISHED |
| accept polished chapter | CHAPTER_POLISHED | READY_FOR_NEXT_CHAPTER |

## 6. 前端调用流程

### 6.1 首页

1. 用户填写题材、风格、篇幅、灵感。
2. 调用 `POST /api/projects`。
3. 成功后跳转 `/projects/:id/concepts`。
4. 自动或手动调用 `POST /api/projects/:id/concepts/generate`。

### 6.2 创意方案页

1. 查询 `GET /api/projects/:id/concepts`。
2. 展示方案。
3. 用户选择方案。
4. 调用 `POST /api/projects/:id/concepts/:conceptId/select`。
5. 跳转 `/projects/:id/outline`。

### 6.3 设定与大纲页

1. 用户点击生成设定。
2. 调用 settings generate。
3. 调用 characters generate。
4. 调用 outlines generate。
5. 展示结果。
6. 用户确认后生成第一章。

### 6.4 章节页

1. 调用 chapter generate。
2. 展示正文。
3. 调用 review。
4. 展示自检。
5. 调用 polish。
6. 展示优化版。
7. 用户接受优化版。

## 7. ContextBuilder 设计

### 7.1 构建创意上下文

```ts
buildConceptContext(projectId)
```

返回：

- project
- constraints

### 7.2 构建设定上下文

```ts
buildSettingContext(projectId)
```

返回：

- project
- selectedConcept
- constraints

### 7.3 构建人物上下文

```ts
buildCharacterContext(projectId)
```

返回：

- project
- selectedConcept
- worldSetting
- constraints

### 7.4 构建大纲上下文

```ts
buildOutlineContext(projectId)
```

返回：

- project
- selectedConcept
- worldSetting
- characters
- constraints

### 7.5 构建章节上下文

```ts
buildChapterContext(projectId, chapterNo)
```

返回：

- project
- selectedConcept
- worldSetting
- characters
- currentOutline
- previousChapters，V1.2 再增强
- constraints

## 8. Repository 清单

| Repository | 职责 |
|---|---|
| ProjectRepository | 项目 CRUD |
| ConceptRepository | 创意方案保存与查询 |
| SettingRepository | 世界观保存与查询 |
| CharacterRepository | 人物保存与查询 |
| OutlineRepository | 大纲保存与查询 |
| ChapterRepository | 章节保存与查询 |
| ReviewRepository | 自检结果保存与查询 |
| ConstraintRepository | 用户约束 |
| AiGenerationLogRepository | AI 日志 |

## 9. Service 清单

| Service | 职责 |
|---|---|
| ProjectService | 项目业务 |
| ConstraintService | 约束业务 |
| PromptService | Prompt 模板 |
| LLMClient | 模型调用 |
| NovelOrchestrator | AI 流程编排 |
| ContextBuilder | 上下文组装 |
