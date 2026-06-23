# NovelAgent V2 系统架构说明书

> 版本：V2.0+（含 V2.5 知识层、V3.0 场景级生成）
> 最后更新：2026-06-10

---

## 1. 系统概述

NovelAgent 是一个 AI 驱动的长篇网络小说自动创作系统。用户输入题材、风格、篇幅和灵感，系统自动完成从创意构思到章节正文的全流程生成，并支持多章节连续创作时的记忆管理、状态追踪和质量控制。

### 1.1 核心能力

| 能力 | 说明 |
|------|------|
| 全流程生成 | 创意→世界观→人物→大纲→正文→自检→润色→接受 |
| 长篇记忆 | 章节摘要、事件日志、人物状态、伏笔追踪、时间态 |
| 质量控制 | 8 维度自检评分、经验评估、张力曲线、风险建议 |
| 场景级生成 | V3.0 逐场景规划→生成→校验→修复→合成 |
| 状态恢复 | 工作流崩溃后自动推断正确状态 |

### 1.2 技术栈

| 层 | 技术 |
|----|------|
| 前端 | Next.js 14 App Router + React 18 + Tailwind CSS |
| 后端 | Fastify 4 + TypeScript |
| ORM | Prisma 5 |
| 数据库 | SQLite |
| LLM | OpenAI 兼容接口（支持 Mock 模式） |
| 包管理 | pnpm monorepo |

### 1.3 目标规模

- 单项目支持 500 章节长篇
- 每 5 章自动快照
- 伏笔池上限 ~12 条活跃伏笔
- 上下文窗口预算控制（V2+）

---

## 2. 系统架构总览

### 2.1 分层架构

```
┌──────────────────────────────────────────────────────────┐
│                     前端 (Next.js)                        │
│  页面层 → API Client (apiFetch) → 后端 REST API          │
├──────────────────────────────────────────────────────────┤
│                     后端 (Fastify)                        │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │              路由层 (Routes)                        │  │
│  │  18 个路由模块，/api 前缀，委托服务层处理          │  │
│  └────────────────────────────────────────────────────┘  │
│                          ↓                               │
│  ┌────────────────────────────────────────────────────┐  │
│  │           编排层 (NovelOrchestrator)                │  │
│  │  状态机守卫 → 生成器调度 → 后处理管道              │  │
│  └────────────────────────────────────────────────────┘  │
│                          ↓                               │
│  ┌──────────┬──────────┬──────────┬───────────────────┐ │
│  │ 生成器   │ 上下文   │ 记忆     │ 知识 (V2.5)      │ │
│  │ Generators│ Context  │ Memory   │ Knowledge         │ │
│  ├──────────┼──────────┼──────────┼───────────────────┤ │
│  │ Concept  │ Builder  │ Pipeline │ RetrievalService  │ │
│  │ Setting  │ V1/V1.5  │ Summary  │ GenreRule         │ │
│  │ Character│ V2/V2.5  │ EventLog │ WritingTemplate   │ │
│  │ Outline  │          │ Snapshot │ StyleCorpus       │ │
│  │ Chapter  │          │ Version  │ ExperienceRule    │ │
│  │ Review   │          │ Cache    │ Evaluation        │ │
│  │ Polish   │          │          │ TensionCurve      │ │
│  └──────────┴──────────┴──────────┴───────────────────┘ │
│                          ↓                               │
│  ┌────────────────────────────────────────────────────┐  │
│  │          基础设施层 (Infrastructure)               │  │
│  │  LLMClient │ PromptService │ ProjectStateGuard     │  │
│  │  WorkflowRecovery │ jsonParser │ retry │ logger    │  │
│  └────────────────────────────────────────────────────┘  │
│                          ↓                               │
│  ┌────────────────────────────────────────────────────┐  │
│  │              仓储层 (Repositories)                  │  │
│  │  18 个仓储，封装 Prisma 数据库访问                 │  │
│  └────────────────────────────────────────────────────┘  │
│                          ↓                               │
│  ┌────────────────────────────────────────────────────┐  │
│  │              Prisma ORM → SQLite                   │  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

### 2.2 Monorepo 结构

```
NovelAgent/
├── apps/
│   ├── api/          # Fastify 后端
│   │   ├── src/
│   │   │   ├── main.ts           # 启动入口
│   │   │   ├── routes/           # 18 个路由模块
│   │   │   ├── services/         # 31+ 服务文件
│   │   │   │   └── scene/       # V3.0 场景服务
│   │   │   ├── repositories/     # 18 个仓储
│   │   │   ├── prompts/          # 17 个提示词模板
│   │   │   └── utils/            # 5 个工具函数
│   │   └── test/                 # 测试
│   └── web/          # Next.js 前端
│       ├── app/                  # App Router 页面
│       └── lib/                 # API Client + 类型
├── packages/
│   └── shared/       # 共享 TypeScript 类型定义
├── prisma/
│   └── schema.prisma # 数据库 Schema（28 模型）
└── doc/              # 版本文档
```

### 2.3 数据流总览

```
用户 → Next.js 页面 (Client Component)
  → apiFetch / api.* 方法
    → Fastify API (localhost:3001/api)
      ├→ Prisma ORM → SQLite (dev.db)
      └→ LLM Provider (OpenAI 兼容 API)
```

---

## 3. 状态机

### 3.1 项目状态枚举

定义于 `packages/shared/src/types/status.ts`，共 20 个状态：

| 状态 | 中文标签 | 类别 |
|------|---------|------|
| `INIT` | 初始 | 起始 |
| `CONCEPT_GENERATING` | 生成创意中 | 中间态 |
| `CONCEPT_GENERATED` | 创意已生成 | 稳态 |
| `CONCEPT_SELECTED` | 创意已选择 | 稳态 |
| `SETTING_GENERATING` | 生成世界观中 | 中间态 |
| `SETTING_GENERATED` | 世界观已生成 | 稳态 |
| `CHARACTER_GENERATING` | 生成人物中 | 中间态 |
| `CHARACTER_GENERATED` | 人物已生成 | 稳态 |
| `OUTLINE_GENERATING` | 生成大纲中 | 中间态 |
| `OUTLINE_GENERATED` | 大纲已生成 | 稳态 |
| `CHAPTER_GENERATING` | 生成章节中 | 中间态 |
| `CHAPTER_GENERATED` | 章节已生成 | 稳态 |
| `CHAPTER_REVIEWING` | 自检中 | 中间态 |
| `CHAPTER_REVIEWED` | 自检完成 | 稳态 |
| `CHAPTER_POLISHING` | 润色中 | 中间态 |
| `CHAPTER_POLISHED` | 润色完成 | 稳态 |
| `CHAPTER_POST_PROCESSING` | 后处理中 | 中间态 |
| `CHAPTER_POST_PROCESSING_FAILED` | 后处理失败 | 异常态 |
| `BATCH_GENERATING` | 批量生成中 | 中间态 |
| `READY_FOR_NEXT_CHAPTER` | 准备下一章 | 稳态 |
| `FAILED` | 失败 | 异常态 |

### 3.2 状态转换图

```
INIT ──generateConcepts──→ CONCEPT_GENERATED
  ↑                            │
  └──── (from FAILED) ──────   ↓ selectConcept
                            CONCEPT_SELECTED
                                 │
                                 ↓ generateSetting
                            SETTING_GENERATED
                                 │
                                 ↓ generateCharacters
                            CHARACTER_GENERATED
                                 │
                                 ↓ generateOutline
                            OUTLINE_GENERATED
                                 │
                                 ↓ generateChapter
              ┌─────────── READY_FOR_NEXT_CHAPTER ←──────┐
              │                │                          │
              │                ↓ generateChapter          │
              │         CHAPTER_GENERATED                 │
              │                │                          │
              │                ↓ reviewChapter            │
              │         CHAPTER_REVIEWED                  │
              │                │                          │
              │                ↓ polishChapter            │
              │         CHAPTER_POLISHED                  │
              │                │                          │
              │                ↓ acceptChapter            │
              │    CHAPTER_POST_PROCESSING                │
              │           │            │                  │
              │           ↓            ↓ (失败)           │
              │    READY_FOR_     CHAPTER_POST_          │
              │    NEXT_CHAPTER  PROCESSING_FAILED       │
              │                      │                   │
              │                      ↓ retryPostProcess  │
              └──────────────────────┘──────────────────┘

任意状态 ──(异常)──→ FAILED ──(recoverProject)──→ 推断的稳态
```

### 3.3 状态转换表

定义于 `STATE_TRANSITIONS`，映射动作到允许的源状态：

| 动作 | 允许的源状态 |
|------|-------------|
| `generateConcepts` | INIT, FAILED |
| `selectConcept` | CONCEPT_GENERATED |
| `generateSetting` | CONCEPT_SELECTED |
| `generateCharacters` | SETTING_GENERATED |
| `generateOutline` | CHARACTER_GENERATED |
| `generateChapter` | OUTLINE_GENERATED, READY_FOR_NEXT_CHAPTER |
| `reviewChapter` | CHAPTER_GENERATED |
| `polishChapter` | CHAPTER_REVIEWED, CHAPTER_POLISHED |
| `acceptChapter` | CHAPTER_POLISHED |
| `acceptOriginalChapter` | CHAPTER_REVIEWED, CHAPTER_POLISHED |
| `retryPostProcess` | CHAPTER_POST_PROCESSING_FAILED |
| `generateNextChapter` | READY_FOR_NEXT_CHAPTER |
| `batchGenerateChapters` | READY_FOR_NEXT_CHAPTER |

### 3.4 状态守卫

`ProjectStateGuard.assertProjectInStatus(project, allowedStatuses, action)` 在每个编排器方法入口处调用，不满足则抛出 `AppError(INVALID_PROJECT_STATE, 409)`。

---

## 4. 服务层详细设计

### 4.1 编排器 — NovelOrchestrator

**文件**：`apps/api/src/services/NovelOrchestrator.ts`（21KB）

核心工作流控制器，协调所有生成步骤和后处理管道。

#### 公共方法

| 方法 | 签名 | 说明 |
|------|------|------|
| `generateConcepts` | `(projectId)` | 生成 3 个创意方案 |
| `selectConcept` | `(projectId, conceptId)` | 选择创意方案 |
| `generateSetting` | `(projectId)` | 生成世界观 |
| `generateCharacters` | `(projectId)` | 生成人物卡 |
| `generateOutline` | `(projectId)` | 生成大纲 |
| `generateChapter` | `(projectId, chapterNo, {mode?})` | 生成章节（支持 `mode: 'scene'`） |
| `reviewChapter` | `(projectId, chapterNo)` | 章节自检 |
| `polishChapter` | `(projectId, chapterNo)` | 章节润色 |
| `acceptChapter` | `(projectId, chapterNo)` | 接受润色版 → 触发后处理 |
| `acceptOriginalChapter` | `(projectId, chapterNo)` | 接受原文版 |
| `generateNextChapter` | `(projectId, {autoReviewAndPolish?})` | 生成下一章（含自动自检润色） |
| `batchGenerateChapters` | `(projectId, count, autoAccept)` | 批量生成 1/3/5 章 |
| `runMvpFlow` | `(projectId)` | 完整 MVP 流程 |

#### 后处理管道（acceptChapter 后自动执行）

```
acceptChapter
  → MemoryPipelineService.runAfterChapterAccepted()
    → ① ChapterVersion (ACCEPTED)
    → ② ChapterSummary（如缺失则生成）
    → ③ StoryEvent → EventLog（幂等同步）
    → ④ CharacterState（如缺失则更新）
    → ⑤ ForeshadowingItem（如缺失则追踪）
    → ⑥ TemporalState 更新
    → ⑦ LiveStateCache 刷新
    → ⑧ StateSnapshot（每 5 章自动快照）
  → ExperienceEvaluationService.evaluateChapter()
  → TensionCurveService.createOrUpdatePoint()
```

#### 续章生成上下文组装

```
generateNextChapter:
  1. 尝试 ContextBuilder V2.5（知识+时间态+快照）
  2. 回退到 V2（时间态+快照）
  3. 回退到 V1.5（摘要+事件+人物状态+伏笔）
  4. 渲染对应提示词模板
  5. 调用 LLM 生成
  6. 解析 JSON 响应
  7. 创建章节 + 版本记录
```

### 4.2 上下文构建器 — ContextBuilder

**文件**：`apps/api/src/services/ContextBuilder.ts`（16KB）

渐进式上下文丰富，4 个版本层层叠加：

| 版本 | 方法 | 上下文内容 |
|------|------|-----------|
| V1 | `buildChapterContext` | 项目信息 + 约束 |
| V1.5 | `buildContinuationChapterContext` | V1 + 章节摘要 + 事件 + 人物状态 + 伏笔 + 上一章结尾 |
| V2 | `buildChapterContextV2` | V1.5 + 时间态 + 快照 + 事件日志检索（含 token 预算控制） |
| V2.5 | `buildChapterContextV25` | V2 + 知识检索 + 体裁规则 + 写作模板 + 风格语料 + 经验规则 + 张力分析 |

### 4.3 记忆管道 — MemoryPipelineService

**文件**：`apps/api/src/services/MemoryPipelineService.ts`（7KB）

章节接受后执行 9 步管道，**每步容错**（错误收集不中断）：

```typescript
interface MemoryPipelineResult {
  chapterVersionCreated: boolean
  chapterSummaryId?: string
  eventLogCount: number
  characterStateCount: number
  foreshadowingCount: number
  temporalStateUpdated: boolean
  snapshotCreated: boolean
  snapshotId?: string
  liveStateCacheUpdated: boolean
  errors: string[]  // 收集的错误
}
```

### 4.4 时间态服务 — TemporalStateService

**文件**：`apps/api/src/services/TemporalStateService.ts`（8KB）

维护故事世界的演化状态，每项目一条记录：

| 字段 | 说明 |
|------|------|
| `currentChapterNo` | 当前章节号 |
| `globalStorySummary` | 全局摘要（3000 字上限） |
| `activeConflicts` | 活跃冲突列表 |
| `activeForeshadowing` | 活跃伏笔列表 |
| `activeCharacters` | 活跃角色列表 |
| `currentLocations` | 当前场景地点 |
| `worldState` | 世界状态 |
| `relationshipState` | 关系网络状态 |

**回归保护**：阻止 `chapterNo <= currentChapterNo` 的更新，防止旧数据覆盖新状态。

### 4.5 事件日志服务 — EventLogService

**文件**：`apps/api/src/services/EventLogService.ts`

- **幂等同步**：`createFromStoryEvents()` 通过 `sourceId` 去重
- **上下文检索**：`getImportantEventsForContext()` 按重要性+时间排序
- **关联检索**：`getRelatedEvents()` 按角色/地点/伏笔过滤

### 4.6 快照服务 — SnapshotService

**文件**：`apps/api/src/services/SnapshotService.ts`

- 每 5 章自动快照（`maybeCreateAutoSnapshot`）
- 支持手动创建
- `getLatestBeforeChapter()` 供上下文构建器使用

### 4.7 版本服务 — ChapterVersionService

**文件**：`apps/api/src/services/ChapterVersionService.ts`

版本类型：`RAW_GENERATED` | `POLISHED` | `ACCEPTED` | `MANUAL_EDIT` | `REGENERATED` | `RESTORED`

恢复操作：先保存当前版本为 `RESTORED`，再恢复目标版本内容。

### 4.8 即时缓存 — LiveStateCacheService

**文件**：`apps/api/src/services/LiveStateCacheService.ts`

反规范化缓存，加速仪表盘读取：

| 缓存字段 | 来源 |
|---------|------|
| `activeCharacters` | TemporalState |
| `activeLocations` | TemporalState |
| `activeConflicts` | TemporalState |
| `activeForeshadowing` | TemporalState |
| `recentEvents` | EventLog |
| `recentSummaries` | ChapterSummary |
| `version` | 递增版本号 |

### 4.9 LLM 客户端 — LLMClient

**文件**：`apps/api/src/services/LLMClient.ts`（20KB）

| 模式 | 行为 |
|------|------|
| `mock` | 返回硬编码中文仙侠小说数据，按 stage 匹配 |
| `openai` | 调用 OpenAI 兼容 API，temperature=0.7，max_tokens=16384，`withRetry` 包装 |

### 4.10 提示词服务 — PromptService

**文件**：`apps/api/src/services/PromptService.ts`

`{{variable}}` 模板引擎：

```typescript
promptService.registerTemplate(stage, template)  // 注册
promptService.render(stage, variables)            // 渲染
```

**17 个模板文件**，覆盖所有生成阶段（概念、设定、人物、大纲、章节、自检、润色、续章、摘要、事件、状态、伏笔、经验评估、创意分析、场景规划/生成/校验/修复/状态补丁/合成）。

### 4.11 工作流恢复 — WorkflowRecoveryService

**文件**：`apps/api/src/services/WorkflowRecoveryService.ts`

级联推断逻辑：

```
最新章节 FINAL + 记忆存在    → READY_FOR_NEXT_CHAPTER
最新章节 FINAL + 记忆缺失    → CHAPTER_POST_PROCESSING_FAILED
润色内容存在                 → CHAPTER_POLISHED
自检结果存在                 → CHAPTER_REVIEWED
章节内容存在                 → CHAPTER_GENERATED
大纲存在                     → OUTLINE_GENERATED
人物存在                     → CHARACTER_GENERATED
世界观存在                   → SETTING_GENERATED
创意已选择                   → CONCEPT_SELECTED
创意存在                     → CONCEPT_GENERATED
无任何产物                   → FAILED（不可恢复）
```

### 4.12 V2.5 知识服务群 — V25KnowledgeServices

**文件**：`apps/api/src/services/V25KnowledgeServices.ts`（24KB）

包含 10 个服务类：

| 服务 | 职责 |
|------|------|
| `V25SeedDataService` | 种子默认知识数据 |
| `KnowledgeBaseService` | 知识条目 CRUD |
| `GenreRuleService` | 体裁规则管理 |
| `WritingTemplateService` | 写作模板管理（含触发标签匹配） |
| `StyleCorpusService` | 风格语料管理 |
| `ExperienceRuleService` | 经验规则管理 |
| `TensionCurveService` | 张力曲线分析（趋势：上升/下降/平稳） |
| `RetrievalService` | 知识检索（6 路并行查询） |
| `ExperienceEvaluationService` | LLM 驱动的章节质量评估 |
| `CreativeAnalysisService` | 跨项目创意分析 |

### 4.13 仪表盘服务 — DashboardService

**文件**：`apps/api/src/services/DashboardService.ts`（32KB）

聚合所有项目状态为单一 DTO，22 路并行查询：

| 区块 | 内容 |
|------|------|
| `project` | 基础项目信息 |
| `model` | LLM 配置与就绪状态 |
| `nextAction` | 推荐的下一步操作 |
| `longformProgress` | 500 章目标进度（7 阶段） |
| `qualityRisk` | 自检评分 + 经验评分 + 张力评分 + 伏笔健康 |
| `memoryHealth` | 记忆管道健康度 |
| `generationMode` | 普通 vs 场景生成推荐 |
| `outlineProgress` | 30 章分阶段大纲覆盖率 |
| `statusMatrix` | 可读状态标签矩阵 |
| `storyHealth` | 冲突、伏笔、钩子覆盖 |
| `risks` | 风险项（danger/warning/info，最多 7 条） |

### 4.14 风险建议服务 — RiskSuggestionService

**文件**：`apps/api/src/services/RiskSuggestionService.ts`（22KB）

| 风险类别 | 触发条件 | 建议动作 |
|---------|---------|---------|
| `LOW_REVIEW_SCORE` | 评分 < 75 | 润色当前章节 / 查看优化版 / 修补下章大纲 / 创建知识规则 |
| `TOO_MANY_OPEN_FORESHADOWING` | 活跃伏笔 ≥ 12 | 修补大纲安排回收 / 分散回收到 3 章 / 创建知识规则 / 查看故事健康 |

### 4.15 V3.0 场景服务群 — V30SceneServices

**文件**：`apps/api/src/services/scene/V30SceneServices.ts`（23KB）

包含 9 个服务类：

| 服务 | 职责 |
|------|------|
| `ScenePlanner` | 规划 3-7 个场景 |
| `SceneContextBuilder` | 构建场景级上下文 |
| `SceneWriter` | 逐场景生成正文 |
| `SceneValidator` | 8 维度校验 |
| `SceneRepairEngine` | 迭代修复 |
| `SceneStateUpdater` | 提取并应用状态补丁 |
| `ChapterComposer` | LLM 驱动的场景合成 |
| `ReactiveGenerationLoop` | 完整场景管道编排 |
| `SceneDebugService` | 调试查询 |

#### 场景生成管道

```
ReactiveGenerationLoop.generateChapterByScenes():
  1. 创建 SceneLoopRun 记录
  2. ScenePlanner.planChapter() → 规划 3-7 场景
  3. 逐场景循环:
     a. SceneWriter.writeScene()     → 生成场景正文
     b. SceneValidator.validateScene() → 8 维度评分
     c. 如需修复:
        - SceneRepairEngine.repairScene() → 修复
        - SceneValidator.validateScene() → 重新校验
     d. SceneStateUpdater.extractPatch() → 提取状态补丁
     e. SceneStateUpdater.applyPatchToLiveState() → 应用到即时状态
  4. ChapterComposer.composeChapter() → LLM 合成完整章节
  5. 更新 loop run 状态
```

---

## 5. 生成器服务

所有生成器遵循统一模式：`promptService.render()` → `llmClient.generate()` → JSON 解析 → 持久化。

| 生成器 | 文件 | 提示词阶段 | 说明 |
|--------|------|-----------|------|
| `ConceptGenerator` | `ConceptGenerator.ts` | `concept` | 生成 3 个创意方案 |
| `SettingGenerator` | `SettingGenerator.ts` | `setting` | 生成世界观 |
| `CharacterGenerator` | `CharacterGenerator.ts` | `character` | 生成人物卡 |
| `OutlineGenerator` | `OutlineGenerator.ts` | `outline` / `outline_extend` | 生成/扩展大纲 |
| `ChapterGenerator` | `ChapterGenerator.ts` | `chapter` | 生成第一章 |
| `ReviewGenerator` | `ReviewGenerator.ts` | `review` / `review_v25` | 8 维度自检 |
| `PolishGenerator` | `PolishGenerator.ts` | `polish` / `polish_v25` | 润色优化 |
| `ChapterSummaryGenerator` | `ChapterSummaryGenerator.ts` | `chapter_summary` | 提取章节摘要 |
| `StoryEventExtractor` | `StoryEventExtractor.ts` | `story_event` | 提取故事事件 |
| `CharacterStateUpdater` | `CharacterStateUpdater.ts` | `character_state` | 更新人物状态 |
| `ForeshadowingTracker` | `ForeshadowingTracker.ts` | `foreshadowing` | 追踪伏笔 |

**续章逻辑**：不在独立生成器中，内联于 `NovelOrchestrator.generateNextChapter()`，使用 `continuation_chapter` 或 `continuation_chapter_v2` 模板。

---

## 6. API 接口清单

所有接口前缀 `/api`，响应格式 `{ success: boolean, data?: T, error?: { code: string, message: string } }`。

### 6.1 项目管理

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects` | 创建项目 |
| GET | `/projects` | 项目列表 |
| GET | `/projects/:id` | 项目详情 |
| PATCH | `/projects/:id` | 更新项目 |
| GET | `/projects/:id/dashboard` | 仪表盘聚合数据 |
| GET | `/projects/:id/risk-suggestions` | 风险建议列表 |
| POST | `/projects/:id/risk-suggestions/:suggestionId/apply` | 应用风险建议 |
| POST | `/projects/:id/recover-workflow-state` | 恢复工作流状态 |
| GET | `/projects/:id/export/chapters` | 导出章节 |

### 6.2 创意与约束

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects/:id/concepts/generate` | 生成创意方案 |
| GET | `/projects/:id/concepts` | 获取创意列表 |
| POST | `/projects/:id/concepts/:conceptId/select` | 选择创意 |
| POST | `/projects/:id/constraints` | 添加约束 |
| GET | `/projects/:id/constraints` | 获取约束列表 |
| PATCH | `/projects/:id/constraints/:constraintId` | 更新约束 |
| DELETE | `/projects/:id/constraints/:constraintId` | 删除约束 |

### 6.3 世界观与人物

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects/:id/settings/generate` | 生成世界观 |
| GET | `/projects/:id/settings` | 获取世界观 |
| POST | `/projects/:id/characters/generate` | 生成人物 |
| GET | `/projects/:id/characters` | 获取人物列表 |

### 6.4 大纲

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects/:id/outlines/generate` | 生成大纲 |
| POST | `/projects/:id/outlines/extend` | 扩展大纲（+30 章） |
| GET | `/projects/:id/outlines` | 获取大纲列表 |
| PATCH | `/projects/:id/outlines/:outlineId` | 编辑大纲 |

### 6.5 章节操作

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects/:id/chapters/generate` | 生成章节（支持 `mode: 'scene'`） |
| GET | `/projects/:id/chapters` | 章节列表 |
| GET | `/projects/:id/chapters/:no` | 章节详情 |
| GET | `/projects/:id/chapters/:no/review-state` | 自检状态 |
| POST | `/projects/:id/chapters/:no/review` | 执行自检 |
| POST | `/projects/:id/chapters/:no/review-polished` | 自检润色版 |
| POST | `/projects/:id/chapters/:no/polish` | 执行润色 |
| POST | `/projects/:id/chapters/:no/accept` | 接受润色版 |
| POST | `/projects/:id/chapters/:no/accept-original` | 接受原文版 |
| POST | `/projects/:id/chapters/:no/use-original-final` | 使用原文作为终稿 |
| POST | `/projects/:id/chapters/:no/repolish-historical` | 重新润色历史章节 |

### 6.6 续章与批量

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects/:id/chapters/next` | 生成下一章 |
| POST | `/projects/:id/chapters/batch` | 批量生成 |
| POST | `/projects/:id/chapters/:no/post-process` | 重试后处理 |

### 6.7 V2.0 记忆系统

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/projects/:id/summaries` | 章节摘要列表 |
| GET | `/projects/:id/summaries/:chapterNo` | 单章摘要 |
| GET | `/projects/:id/events` | 故事事件列表 |
| GET | `/projects/:id/character-states` | 人物状态列表 |
| GET | `/projects/:id/foreshadowing` | 伏笔列表 |
| GET | `/projects/:id/temporal-state` | 时间态 |
| POST | `/projects/:id/temporal-state/rebuild` | 重建时间态 |
| GET | `/projects/:id/event-logs` | 事件日志列表 |
| GET | `/projects/:id/event-logs/:eventId` | 单条事件日志 |
| GET | `/projects/:id/snapshots` | 快照列表 |
| POST | `/projects/:id/snapshots` | 创建手动快照 |
| GET | `/projects/:id/snapshots/:snapshotId` | 快照详情 |
| GET | `/projects/:id/chapters/:no/versions` | 章节版本历史 |
| POST | `/projects/:id/chapters/:no/versions/:versionId/restore` | 恢复版本 |
| GET | `/projects/:id/live-state-cache` | 即时缓存 |
| POST | `/projects/:id/live-state-cache/refresh` | 刷新缓存 |

### 6.8 V2.5 知识系统

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/v25/seed` | 种子默认数据 |
| CRUD | `/knowledge`, `/genre-rules`, `/writing-templates`, `/style-corpus`, `/experience-rules` | 知识库 5 资源 CRUD |
| POST | `/projects/:id/chapters/:no/experience-evaluate` | 经验评估 |
| GET | `/projects/:id/chapters/:no/experience-evaluation` | 获取评估结果 |
| GET | `/projects/:id/tension-curve` | 张力曲线 |
| POST | `/projects/:id/chapters/:no/tension-curve` | 创建张力点 |
| GET | `/projects/:id/tension-analysis` | 张力分析 |
| GET | `/projects/:id/creative-analysis` | 创意分析 |
| POST | `/projects/:id/creative-analysis/generate` | 生成创意分析 |

### 6.9 V3.0 场景系统

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/projects/:id/chapters/:no/scenes/plan` | 规划场景 |
| GET | `/projects/:id/chapters/:no/scenes/plans` | 场景规划列表 |
| POST | `/projects/:id/chapters/:no/scenes/:sceneNo/generate` | 生成场景 |
| GET | `/projects/:id/chapters/:no/scenes/drafts` | 场景草稿列表 |
| GET | `/projects/:id/chapters/:no/scenes/:sceneNo` | 场景详情 |
| POST | `/projects/:id/chapters/:no/scenes/:sceneNo/validate` | 校验场景 |
| POST | `/projects/:id/chapters/:no/scenes/:sceneNo/repair` | 修复场景 |
| POST | `/projects/:id/chapters/:no/scenes/generate-loop` | 场景生成循环 |
| GET | `/projects/:id/chapters/:no/scenes/loop-runs` | 循环运行记录 |
| POST | `/projects/:id/chapters/:no/scenes/compose` | 合成章节 |
| GET | `/projects/:id/chapters/:no/scenes/composition` | 合成结果 |

### 6.10 系统配置

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/llm-settings` | LLM 配置 |
| PUT | `/llm-settings` | 更新 LLM 配置 |
| POST | `/llm-settings/test` | 测试 LLM 连接 |
| GET | `/health` | 健康检查 |
| GET | `/projects/:id/logs` | AI 生成日志 |

---

## 7. 数据库设计

### 7.1 ER 概览

SQLite，28 个模型，Prisma ORM。`NovelProject` 为根实体，所有子实体级联删除。

```
NovelProject (1) ─┬── (N) NovelConcept
                   ├── (1) WorldSetting
                   ├── (N) CharacterCard
                   ├── (N) NovelOutline
                   ├── (N) NovelChapter ─── (N) ChapterReview
                   │                    └── (N) ChapterVersion
                   ├── (1) TemporalState
                   ├── (N) EventLog
                   ├── (N) StateSnapshot
                   ├── (1) LiveStateCache
                   ├── (N) ChapterSummary
                   ├── (N) StoryEvent
                   ├── (N) CharacterState
                   ├── (N) ForeshadowingItem
                   ├── (N) ProjectConstraint
                   ├── (N) AiGenerationLog
                   ├── (N) ExperienceEvaluation
                   ├── (N) TensionCurvePoint
                   ├── (N) ScenePlan
                   ├── (N) SceneDraft
                   ├── (N) SceneValidation
                   ├── (N) SceneRepair
                   ├── (N) SceneStatePatch
                   ├── (N) SceneLoopRun
                   └── (N) ChapterComposition
```

### 7.2 模型分组

#### 核心流程模型（6 个）

| 模型 | 唯一约束 | 关键字段 |
|------|---------|---------|
| `NovelProject` | id | title, genre, style, lengthType, status, currentStage, selectedConceptId, chapterCounters |
| `NovelConcept` | (projectId, id) | title, logline, sellingPoint, goldenFinger, protagonist, conflict, rhythm |
| `WorldSetting` | projectId (1:1) | worldview, powerSystem, cultivationLevels, geography, factions, resources, rules |
| `CharacterCard` | (projectId, id) | role, identity, personality, goal, motivation, secret, ability, weakness, relationship, growthArc |
| `NovelOutline` | (projectId, chapterNo) | chapterTitle, chapterGoal, mainEvent, conflict, characterChange, foreshadowing, hook |
| `NovelChapter` | (projectId, chapterNo) | content, polishedContent, finalContent, status, wordCount |

#### 记忆管道模型（8 个）

| 模型 | 说明 | 生命周期 |
|------|------|---------|
| `ChapterSummary` | 章节摘要 + 关键事件 + 人物变化 | 章节接受时生成 |
| `StoryEvent` | 结构化事件（类型、重要性、因果） | 章节接受时提取 |
| `CharacterState` | 逐章人物状态快照 | 章节接受时更新 |
| `ForeshadowingItem` | 伏笔追踪（OPEN/RESOLVED/ABANDONED） | 章节接受时追踪 |
| `TemporalState` | 全局时间态（1:1 项目） | 章节接受时更新 |
| `EventLog` | 不可变事件日志 | 从 StoryEvent 幂等同步 |
| `StateSnapshot` | 周期状态快照 | 每 5 章自动 / 手动 |
| `LiveStateCache` | 反规范化缓存（1:1 项目） | 章节接受时刷新 |

#### 版本管理模型（1 个）

| 模型 | 说明 |
|------|------|
| `ChapterVersion` | 版本类型 + 版本号 + 内容 + 变更原因，唯一约束 (chapterId, versionNo) |

#### V2.5 知识模型（5 个）

| 模型 | 说明 |
|------|------|
| `KnowledgeEntry` | 系统级/项目级知识条目（scope, category, priority） |
| `GenreRule` | 体裁规则（ruleType, examples, priority） |
| `WritingTemplate` | 写作模板（structure JSON, triggerTags） |
| `StyleCorpus` | 风格语料（contentType: narration/dialogue/etc） |
| `ExperienceRule` | 经验规则（ruleCategory, applyStage, weight） |

#### V3.0 场景模型（7 个）

| 模型 | 唯一约束 | 说明 |
|------|---------|------|
| `ScenePlan` | (projectId, chapterNo, sceneNo) | 场景规划 |
| `SceneDraft` | (projectId, chapterNo, sceneNo) | 场景草稿 |
| `SceneValidation` | - | 校验结果（7 维度评分） |
| `SceneRepair` | - | 修复记录 |
| `SceneStatePatch` | - | 状态补丁（人物/地点/冲突/伏笔/物品/修为/关系/事件变化） |
| `SceneLoopRun` | - | 循环运行记录 |
| `ChapterComposition` | - | 合成结果（含过渡说明和润色说明） |

#### 配置与监控模型（4 个）

| 模型 | 说明 |
|------|------|
| `ProjectConstraint` | 用户/AI 约束（constraintType, source） |
| `AiGenerationLog` | LLM 调用日志（prompt, rawResponse, timing） |
| `LLMSettings` | LLM 配置（单例 id="default"） |
| `RetrievalLog` / `TemplateUsageLog` | 检索和模板使用追踪 |

---

## 8. 前端架构

### 8.1 页面结构

| 路由 | 组件 | 大小 | 说明 |
|------|------|------|------|
| `/` | `HomePage` | 7KB | 创建项目表单 |
| `/projects` | `ProjectsPage` | 5KB | 项目列表卡片 |
| `/projects/:id` | `ProjectDashboardPage` | 28KB | 仪表盘（聚合视图） |
| `/projects/:id/concepts` | `ConceptsPage` | 5KB | 创意选择 |
| `/projects/:id/outline` | `OutlinePage` | 20KB | 大纲编辑（30 章分阶段） |
| `/projects/:id/chapters/:no` | `ChapterPage` | 45KB | 章节详情（最复杂页面） |
| `/projects/:id/diagnostics` | `DiagnosticsPage` | 51KB | 9 标签诊断面板 |
| `/knowledge` | `KnowledgePage` | 25KB | 知识库管理（5 标签） |
| `/settings` | `SettingsPage` | 6KB | LLM 配置 |

### 8.2 数据获取模式

- **无外部状态管理库**（无 Redux/Zustand/SWR/TanStack Query）
- 所有页面为 Client Component，`useEffect` + `apiFetch` 挂载时获取
- 无缓存、无乐观更新、无后台重验证
- 每次导航触发全新 API 调用

### 8.3 API Client

**文件**：`apps/web/lib/api.ts`

`apiFetch<T>(path, options)` 统一封装：
- 前缀 `NEXT_PUBLIC_API_URL`（默认 `http://localhost:3001/api`）
- Content-Type: JSON
- 解包 `{ success, data }` 信封
- `res.ok` + `data.success` 双重校验

87 个 API 方法，覆盖全部后端接口。

### 8.4 诊断页面 9 标签

| 标签 | 内容 |
|------|------|
| status | 工作流状态矩阵 + 下一步推荐 |
| outline | 30 章分阶段覆盖率 + 缺失检测 |
| quality | 自检评分 + 经验评分 + 张力曲线 |
| story | 冲突/伏笔/钩子健康度 |
| memory | 记忆管道各步骤健康度 |
| scene | 场景生成管道状态 |
| logs | AI 生成日志 |
| versions | 章节版本历史 |
| knowledge | 知识库条目 |

---

## 9. 版本演进

### 9.1 版本能力矩阵

| 版本 | 新增能力 | 关键服务/模型 |
|------|---------|--------------|
| V1.0 | 基础全流程：创意→世界观→人物→大纲→章节→自检→润色 | 7 生成器 + 6 核心模型 |
| V1.5 | 续章生成 + 章节摘要 + 事件 + 人物状态 + 伏笔 | `ContextBuilder V1.5`, `continuation_chapter` 模板 |
| V2.0 | 时间态 + 事件日志 + 快照 + 版本管理 + 即时缓存 | `TemporalStateService`, `EventLogService`, `SnapshotService`, `ChapterVersionService`, `LiveStateCacheService` |
| V2.5 | 知识库 + 体裁规则 + 写作模板 + 风格语料 + 经验评估 + 张力曲线 | `V25KnowledgeServices`（10 子服务）, 5 知识模型 |
| V3.0 | 场景级反应式生成 | `V30SceneServices`（9 子服务）, 7 场景模型 |

### 9.2 上下文构建演进

```
V1    : 项目 + 约束
V1.5  : V1 + 摘要 + 事件 + 人物状态 + 伏笔 + 上章结尾
V2    : V1.5 + 时间态 + 快照 + 事件日志检索（token 预算）
V2.5  : V2 + 知识检索 + 体裁规则 + 模板 + 风格 + 经验 + 张力
```

### 9.3 提示词模板演进

```
V1    : concept, setting, character, outline, chapter, review, polish
V1.5  : + continuation_chapter
V2    : + continuation_chapter_v2, chapter_summary, story_event, character_state, foreshadowing
V2.5  : + experience_evaluate, creative_analysis, review_v25, polish_v25
V3    : + scene_plan, scene_write, scene_validate, scene_repair, scene_state_patch, scene_compose
```

---

## 10. 跨切关注点

### 10.1 错误处理

- `AppError` + `ErrorCode` 枚举（20 个错误码），定义于 `utils/errors.ts`
- 路由层统一错误处理器：`AppError` → 结构化响应，其他 → 500
- 状态守卫：`INVALID_PROJECT_STATE` → HTTP 409
- 记忆管道：每步容错，错误收集于 `MemoryPipelineResult.errors`

### 10.2 JSON 解析

`jsonParser.ts` 提供多策略修复：

1. 代码块提取（```json ... ```）
2. 花括号匹配
3. 尾逗号修复
4. 中文括号注解移除
5. 纯文本章节提取（兜底）

### 10.3 重试机制

`retry.ts`：`withRetry<T>(fn, maxRetries, delayMs)`，LLM 调用默认包装。

### 10.4 幂等性保障

- EventLog 同步通过 `sourceId` 去重
- 记忆管道每步检查数据是否已存在
- 快照创建检查章节间隔

### 10.5 回归保护

- TemporalState 阻止旧章节数据覆盖新状态
- ChapterVersion 递增版本号

### 10.6 日志系统

- `utils/logger.ts`：分级日志（debug/info/warn/error），`LOG_LEVEL` 环境变量控制
- `AiGenerationLog`：每次 LLM 调用记录 prompt、响应、耗时、成功状态
- `RetrievalLog` / `TemplateUsageLog`：知识检索和模板使用追踪

### 10.7 共享类型

`packages/shared` 定义所有跨前后端类型：
- `ProjectStatus` 枚举 + `STATE_TRANSITIONS` 转换表
- 所有 DTO 接口（`ProjectDto`, `DashboardDto`, `RiskSuggestionDto` 等）
- LLM 类型（`LLMGenerateInput/Output`, `AiLogDto` 等）

> **注意**：当前前端页面组件从 `@/lib/types.ts` 导入类型，与 shared 包存在重复定义，是维护风险。

---

## 11. 测试架构

| 项目 | 配置 |
|------|------|
| 框架 | Vitest |
| 环境 | Node |
| 执行模式 | `singleFork: true`，`fileParallelism: false`（串行，避免 SQLite 并发冲突） |
| 超时 | Hook 120s，Test 300s（LLM 调用慢） |
| 测试文件 | `apps/api/test/workflow.test.ts`（唯一） |
| 覆盖率目标 | 80% |

测试辅助：
- `TEST_PREFIX` 命名约定，`afterAll()` 清理
- `buildProjectToOutline()` 工作流搭建辅助函数

---

## 12. 部署与运维

### 12.1 环境变量

```env
DATABASE_URL="file:<绝对路径>/prisma/dev.db"
LLM_PROVIDER="mock" | "openai"
LLM_MODEL="<模型名>"
OPENAI_API_KEY="<API Key>"
OPENAI_BASE_URL="<API Base URL>"
APP_ENV="development"
LOG_LEVEL="debug"
```

### 12.2 迁移脚本

| 脚本 | 说明 |
|------|------|
| `apps/api/scripts/migrate-v15-to-v20.ts` | V1.5 → V2.0 数据迁移 |
| `prisma/apply_v25_migration.js` | V2.0 → V2.5 Schema 迁移 |
| `prisma/apply_v30_migration.js` | V2.5 → V3.0 Schema 迁移 |
| `apps/api/scripts/seed-v25-knowledge.ts` | V2.5 默认知识数据种子 |

### 12.3 常见问题

| 问题 | 解决方案 |
|------|---------|
| 端口冲突 (3000/3001) | `netstat -ano \| findstr :3001` → `taskkill /PID <pid> /F` |
| Prisma 客户端错误 | 删除 `node_modules/.prisma` → `pnpm install` → `npx prisma generate` |
| Next.js 缓存损坏 | 停止 dev server → 删除 `.next` → 重启 |
| LLM API 错误 | 检查 `.env` 中 `OPENAI_API_KEY` 和 `OPENAI_BASE_URL` |
| 后处理卡住 | DashboardService 自动检测并修正 `CHAPTER_POST_PROCESSING` 状态 |
