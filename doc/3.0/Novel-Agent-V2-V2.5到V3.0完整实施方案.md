# Novel Agent V2 — V2.5 到 V3.0 完整实施方案



---

# README.md

# Novel Agent V2 — V2.5 到 V3.0 文档包

本目录用于指导 Novel Agent V2 从 **V2.5 知识库与经验驱动版** 升级到 **V3.0 场景级反应式生成版**。

## V2.5 已完成基础

V2.5 已完成知识库、题材规则、写作模板、风格语料、经验规则、经验评估、张力曲线、RetrievalService、ContextBuilder 2.5、ReviewGenerator 2.5、PolishGenerator 2.5 和创作分析报告。

## V3.0 核心目标

V3.0 的核心变化是：

```text
从：章节级一次性生成
到：场景级规划 → 场景生成 → 场景校验 → 局部修复 → 状态更新 → 合成章节
```

V3.0 重点实现：

1. ScenePlanner 场景规划器
2. SceneContextBuilder 场景上下文构建器
3. SceneWriter 场景生成器
4. SceneValidator 场景校验器
5. SceneRepairEngine 局部修复引擎
6. SceneStateUpdater 场景状态更新器
7. ChapterComposer 章节合成器
8. ReactiveGenerationLoop 反应式生成循环
9. ChapterGenerator 双模式：chapterMode / sceneMode
10. 前端场景队列、场景详情、校验、修复和合成 UI

## 文档清单

| 文件 | 内容 |
|---|---|
| 01-V3.0版本目标与范围.md | V3.0 的目标、边界和验收标准 |
| 02-V3.0场景级数据模型设计.md | ScenePlan、SceneDraft、SceneValidation、SceneRepair、SceneStatePatch 等 |
| 03-V3.0后端服务与API设计.md | ScenePlanner、ReactiveGenerationLoop、Validator、RepairEngine、Composer |
| 04-V3.0前端交互设计.md | 场景队列、场景详情、校验结果、局部修复、章节合成 UI |
| 05-V3.0场景循环与Prompt设计.md | 场景规划、场景生成、场景校验、局部修复、章节合成 Prompt |
| 06-V3.0迁移计划与测试验收.md | 从 V2.5 平滑升级、测试和验收标准 |
| 07-Codex开发提示词.md | 可直接交给 Codex 的开发提示词 |
| Novel-Agent-V2-V2.5到V3.0完整实施方案.md | 合并版完整文档 |


---

# 01-V3.0版本目标与范围.md

# V3.0 版本目标与范围

## 1. 版本定位

V2.5 已经让系统具备“知识库 + 经验规则 + 模板 + 张力曲线”的能力，系统可以更像商业网文地生成章节。

但 V2.5 仍然主要是“章节级生成”：

```text
读取章节大纲 → 组装长篇状态、知识、模板、经验 → 一次性生成整章正文 → 自检 → 润色
```

这个模式在普通章节可用，但在复杂章节上容易出现：长章结构失控、中段拖沓、场景目标不清、人物行动跳跃、局部问题只能整章重写、复杂战斗/拍卖/秘境/反转稳定性不足、章节内状态变化难以追踪。

V3.0 的定位是：**场景级反应式生成引擎**。

## 2. V3.0 核心目标

V3.0 要把章节生成升级为：

```text
章节目标分析
  ↓
ScenePlanner 拆分场景
  ↓
SceneQueue 排队
  ↓
SceneWriter 逐场景生成
  ↓
SceneValidator 即时校验
  ↓
SceneRepairEngine 局部修复
  ↓
SceneStateUpdater 更新临时状态
  ↓
ChapterComposer 合成整章
  ↓
ChapterReview / ExperienceEvaluation / Polish
  ↓
MemoryPipeline 写入长篇状态
```

核心变化：从“整章生成后再发现问题”，变成“每个场景生成后立即发现并修复问题”。

## 3. V3.0 必须实现内容

```text
1. ScenePlan 场景计划
2. SceneDraft 场景草稿
3. SceneValidation 场景校验结果
4. SceneRepair 场景修复记录
5. SceneStatePatch 场景状态补丁
6. SceneLoopRun 场景循环运行记录
7. ChapterComposition 章节合成记录
8. ScenePlanner 场景规划器
9. SceneContextBuilder 场景上下文构建器
10. SceneWriter 场景生成器
11. SceneValidator 场景校验器
12. SceneRepairEngine 局部修复引擎
13. SceneStateUpdater 场景状态更新器
14. ChapterComposer 章节合成器
15. ReactiveGenerationLoop 反应式生成循环
16. ChapterGenerator 双模式：chapterMode / sceneMode
17. 前端场景队列与调试 UI
```

## 4. V3.0 不做内容

V3.0 不做 Patch Agent、Branch 多分支世界线、多人协作、自然语言任意修改意图识别、复杂版本影响分析、全局图谱推理、外部互联网 RAG、自动发布平台、读者反馈闭环。

这些属于 V3.5 和 V4.0。V3.0 专注于**场景级生成质量和稳定性**。

## 5. V3.0 与已有版本关系

```text
V1.0：首章闭环
V1.5：连续章节生成
V2.0：长篇状态与记忆
V2.5：知识库与经验驱动
V3.0：场景级反应式生成
V3.5：Patch / Branch / 多模式调度
```

V3.0 不是替代 V2.5，而是使用 V2.5 的知识、模板、经验、张力曲线作为场景规划和校验依据。

## 6. V3.0 验收标准

### 功能验收

```text
1. 可以为章节生成 ScenePlan
2. ScenePlan 至少包含 3-7 个场景
3. 每个场景有目标、冲突、人物、地点、张力要求和输出要求
4. 系统可以按 SceneQueue 逐个生成场景
5. 每个 SceneDraft 生成后自动执行 SceneValidation
6. 校验失败时可以自动执行 SceneRepair
7. 修复后重新校验
8. 每个场景生成 SceneStatePatch
9. 所有场景完成后可以合成章节
10. 章节合成后继续走 V2.5 自检、经验评估和 V2.0 MemoryPipeline
```

### 质量验收

```text
1. 长章结构比整章直出更清晰
2. 战斗、拍卖、反转等复杂章节更稳定
3. 局部问题可以修复，不必整章重写
4. 章节内人物状态变化更连贯
5. 结尾钩子更容易稳定达成
```

### 工程验收

```text
1. 不破坏 V2.5 章节级生成
2. 章节生成支持 sceneMode 开关
3. Mock 模式支持完整场景循环
4. 场景级数据可查看、可调试
5. 核心服务有测试
6. README 更新
```


---

# 02-V3.0场景级数据模型设计.md

# V3.0 场景级数据模型设计

## 1. 设计原则

V3.0 新增场景级数据模型，但不删除 V2.5 已有模型。V2.5 模型继续负责 TemporalState、EventLog、StateSnapshot、ChapterVersion、KnowledgeEntry、GenreRule、WritingTemplate、StyleCorpus、ExperienceRule、ExperienceEvaluation、TensionCurvePoint。

V3.0 新增模型负责：场景计划、场景草稿、场景校验、场景修复、场景状态补丁、场景循环运行记录、章节合成记录。

## 2. 数据模型总览

新增模型：

```text
ScenePlan
SceneDraft
SceneValidation
SceneRepair
SceneStatePatch
SceneLoopRun
ChapterComposition
```

## 3. ScenePlan 场景计划表

保存某一章被拆分后的场景计划。

```prisma
model ScenePlan {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  outlineId       String?
  sceneNo         Int
  sceneTitle      String
  sceneType       String
  sceneGoal       String   @db.Text
  location        String?
  characters      Json?
  conflict        String?  @db.Text
  tensionTarget   Int      @default(50)
  coolPointTarget Int      @default(50)
  hookRequirement String?  @db.Text
  requiredEvents  Json?
  requiredStateChanges Json?
  relatedTemplates Json?
  relatedForeshadowing Json?
  status          String   @default("PLANNED")
  rawResponse     String?  @db.Text
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  @@unique([projectId, chapterNo, sceneNo])
  @@index([projectId, chapterNo])
  @@index([status])
}
```

sceneType 建议：SETUP、CONFLICT、ESCALATION、ACTION、REVEAL、COOL_POINT、TRANSITION、EMOTION、HOOK。

status 建议：PLANNED、GENERATING、GENERATED、VALIDATING、VALIDATED、REPAIRING、REPAIRED、FAILED、COMPOSED。

## 4. SceneDraft 场景草稿表

保存每个场景生成出来的正文。

```prisma
model SceneDraft {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  scenePlanId     String
  sceneNo         Int
  content         String   @db.Text
  wordCount       Int      @default(0)
  generationMode  String   @default("scene")
  usedContext     Json?
  usedTemplates   Json?
  usedRules       Json?
  status          String   @default("GENERATED")
  rawResponse     String?  @db.Text
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  scenePlan       ScenePlan @relation(fields: [scenePlanId], references: [id], onDelete: Cascade)
  @@index([projectId, chapterNo])
  @@index([scenePlanId])
}
```

## 5. SceneValidation 场景校验表

保存场景级校验结果。

```prisma
model SceneValidation {
  id                  String   @id @default(cuid())
  projectId           String
  chapterNo           Int
  scenePlanId         String
  sceneDraftId        String
  overallScore        Int
  goalAchieved        Boolean  @default(false)
  consistencyScore    Int      @default(0)
  characterScore      Int      @default(0)
  conflictScore       Int      @default(0)
  rhythmScore         Int      @default(0)
  tensionScore        Int      @default(0)
  hookScore           Int      @default(0)
  problems            Json?
  suggestions         Json?
  needsRepair         Boolean  @default(false)
  repairInstructions  String?  @db.Text
  rawResponse         String?  @db.Text
  createdAt           DateTime @default(now())
  project             NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  scenePlan           ScenePlan @relation(fields: [scenePlanId], references: [id], onDelete: Cascade)
  sceneDraft          SceneDraft @relation(fields: [sceneDraftId], references: [id], onDelete: Cascade)
  @@index([projectId, chapterNo])
  @@index([needsRepair])
}
```

## 6. SceneRepair 场景修复表

保存场景的局部修复记录。

```prisma
model SceneRepair {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  scenePlanId     String
  sceneDraftId    String
  repairRound     Int      @default(1)
  beforeContent   String   @db.Text
  afterContent    String   @db.Text
  repairReason    String   @db.Text
  repairResult    Json?
  createdAt       DateTime @default(now())
  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  scenePlan       ScenePlan @relation(fields: [scenePlanId], references: [id], onDelete: Cascade)
  sceneDraft      SceneDraft @relation(fields: [sceneDraftId], references: [id], onDelete: Cascade)
  @@index([projectId, chapterNo])
  @@index([scenePlanId])
}
```

## 7. SceneStatePatch 场景状态补丁表

每个场景完成后，提取场景造成的状态变化。V3.0 只做“场景内状态补丁”，不做 V3.5 的全局 Patch Agent。

```prisma
model SceneStatePatch {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  sceneNo         Int
  sceneDraftId    String
  characterChanges Json?
  locationChanges  Json?
  conflictChanges  Json?
  foreshadowingChanges Json?
  itemChanges      Json?
  powerChanges     Json?
  relationshipChanges Json?
  eventCandidates  Json?
  appliedToLiveState Boolean @default(false)
  appliedAt       DateTime?
  createdAt       DateTime @default(now())
  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  sceneDraft      SceneDraft @relation(fields: [sceneDraftId], references: [id], onDelete: Cascade)
  @@index([projectId, chapterNo])
  @@index([sceneNo])
}
```

## 8. SceneLoopRun 场景循环运行记录

```prisma
model SceneLoopRun {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  status          String   @default("RUNNING")
  totalScenes     Int      @default(0)
  completedScenes Int      @default(0)
  repairedScenes  Int      @default(0)
  failedScenes    Int      @default(0)
  startedAt       DateTime @default(now())
  finishedAt      DateTime?
  errorMessage    String?  @db.Text
  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  @@index([projectId, chapterNo])
  @@index([status])
}
```

status：RUNNING、COMPLETED、FAILED、CANCELLED。

## 9. ChapterComposition 章节合成记录

```prisma
model ChapterComposition {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  loopRunId       String?
  sceneDraftIds   Json
  composedContent String   @db.Text
  transitionNotes Json?
  polishNotes     Json?
  wordCount       Int      @default(0)
  rawResponse     String?  @db.Text
  createdAt       DateTime @default(now())
  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  @@index([projectId, chapterNo])
}
```

## 10. 与 NovelChapter 的关系

V3.0 最终仍然写入 `NovelChapter`。

```text
SceneDraft 多条 → ChapterComposition → NovelChapter.content → ChapterReview / ExperienceEvaluation / Polish → NovelChapter.final_content
```

Scene 数据是生成过程和调试数据；NovelChapter 仍然是章节最终产物。


---

# 03-V3.0后端服务与API设计.md

# V3.0 后端服务与 API 设计

## 1. 后端升级目标

V3.0 后端新增场景级反应式生成引擎。

新增服务：

```text
ScenePlanner
SceneContextBuilder
SceneWriter
SceneValidator
SceneRepairEngine
SceneStateUpdater
ChapterComposer
ReactiveGenerationLoop
SceneDebugService
```

建议新增目录：

```text
apps/api/src/services/scene/
```

---

## 2. ScenePlanner

### 职责

根据章节大纲、TemporalState、张力曲线、写作模板和经验规则，把一章拆成多个场景。

### 文件位置

```text
apps/api/src/services/scene/ScenePlanner.ts
```

### 方法

```ts
export class ScenePlanner {
  async planChapter(input: {
    projectId: string
    chapterNo: number
    forceRegenerate?: boolean
  }): Promise<ScenePlan[]>
}
```

### 输入上下文

```text
ContextBuilder 2.5
当前章节大纲
TemporalState
TensionAnalysis
WritingTemplate
ExperienceRule
ActiveForeshadowing
```

### 输出字段

```text
sceneNo
sceneTitle
sceneType
sceneGoal
location
characters
conflict
tensionTarget
coolPointTarget
hookRequirement
requiredEvents
requiredStateChanges
relatedTemplates
relatedForeshadowing
```

---

## 3. SceneContextBuilder

### 职责

为单个场景构建上下文。章节级上下文太大，场景级上下文要更聚焦。

### 文件位置

```text
apps/api/src/services/scene/SceneContextBuilder.ts
```

### 方法

```ts
export class SceneContextBuilder {
  async buildSceneContext(input: {
    projectId: string
    chapterNo: number
    sceneNo: number
  }): Promise<SceneContext>
}
```

### 场景上下文组成

```text
项目基础信息
当前章节大纲
ScenePlan
上一场景摘要
已完成场景状态补丁
TemporalState
LiveStateCache
相关人物状态
相关事件
活跃伏笔
命中模板
题材规则
经验规则
风格语料
张力要求
用户约束
```

---

## 4. SceneWriter

### 职责

根据 SceneContext 生成单个场景正文。

### 文件位置

```text
apps/api/src/services/scene/SceneWriter.ts
```

### 方法

```ts
export class SceneWriter {
  async writeScene(input: {
    projectId: string
    chapterNo: number
    scenePlanId: string
  }): Promise<SceneDraft>
}
```

### 输出

```text
SceneDraft.content
SceneDraft.usedContext
SceneDraft.usedTemplates
SceneDraft.usedRules
```

---

## 5. SceneValidator

### 职责

校验场景是否达成目标，并判断是否需要修复。

### 文件位置

```text
apps/api/src/services/scene/SceneValidator.ts
```

### 方法

```ts
export class SceneValidator {
  async validateScene(input: {
    projectId: string
    chapterNo: number
    sceneDraftId: string
  }): Promise<SceneValidation>
}
```

### 校验维度

```text
目标是否达成
人物一致性
世界观一致性
冲突强度
节奏
张力目标
爽点目标
结尾衔接
是否引入设定冲突
是否破坏伏笔
是否与前一场景断裂
```

### 修复判定

建议：

```text
overallScore < 75：需要修复
goalAchieved = false：需要修复
存在 high severity 问题：需要修复
```

---

## 6. SceneRepairEngine

### 职责

对有问题的场景做局部修复。

### 文件位置

```text
apps/api/src/services/scene/SceneRepairEngine.ts
```

### 方法

```ts
export class SceneRepairEngine {
  async repairScene(input: {
    projectId: string
    chapterNo: number
    sceneDraftId: string
    validationId: string
    maxRounds?: number
  }): Promise<SceneDraft>
}
```

### 修复策略

```text
默认最多修复 2 轮
保留原场景剧情结果
只修复问题部分
不引入新的设定
不改变章节大纲目标
修复后重新执行 validateScene
```

---

## 7. SceneStateUpdater

### 职责

从场景正文提取状态变化，并写入 SceneStatePatch，再更新 LiveStateCache 的临时状态。

### 文件位置

```text
apps/api/src/services/scene/SceneStateUpdater.ts
```

### 方法

```ts
export class SceneStateUpdater {
  async extractPatch(input: {
    projectId: string
    chapterNo: number
    sceneDraftId: string
  }): Promise<SceneStatePatch>

  async applyPatchToLiveState(input: {
    projectId: string
    patchId: string
  }): Promise<void>
}
```

---

## 8. ChapterComposer

### 职责

把多个 SceneDraft 合成完整章节。

### 文件位置

```text
apps/api/src/services/scene/ChapterComposer.ts
```

### 方法

```ts
export class ChapterComposer {
  async composeChapter(input: {
    projectId: string
    chapterNo: number
    loopRunId?: string
  }): Promise<ChapterComposition>
}
```

### 合成要求

```text
保持场景顺序
补充自然过渡
消除重复信息
统一语言风格
强化章节标题和结尾钩子
不改变场景核心事件
```

---

## 9. ReactiveGenerationLoop

### 职责

控制完整场景级生成流程。

### 文件位置

```text
apps/api/src/services/scene/ReactiveGenerationLoop.ts
```

### 方法

```ts
export class ReactiveGenerationLoop {
  async generateChapterByScenes(input: {
    projectId: string
    chapterNo: number
    options?: {
      forceReplan?: boolean
      maxRepairRounds?: number
      autoCompose?: boolean
    }
  }): Promise<ReactiveGenerationResult>
}
```

### 流程

```text
1. 创建 SceneLoopRun
2. 调用 ScenePlanner 生成 ScenePlan
3. 按 sceneNo 排序
4. 对每个 ScenePlan：
   a. SceneWriter 生成 SceneDraft
   b. SceneValidator 校验
   c. 如果 needsRepair，SceneRepairEngine 修复
   d. 修复后再次校验
   e. SceneStateUpdater 提取 SceneStatePatch
   f. 应用 patch 到 LiveStateCache
5. 所有场景完成后，ChapterComposer 合成章节
6. 写入 NovelChapter.content
7. 创建 ChapterVersion
8. 更新 SceneLoopRun 状态
9. 返回结果
```

### ReactiveGenerationResult

```ts
export interface ReactiveGenerationResult {
  loopRunId: string
  projectId: string
  chapterNo: number
  sceneCount: number
  repairedSceneCount: number
  failedSceneCount: number
  compositionId?: string
  chapterId?: string
  status: "COMPLETED" | "FAILED"
}
```

---

## 10. ChapterGenerator 改造

V3.0 后 ChapterGenerator 支持：

```text
chapterMode：沿用 V2.5 整章生成
sceneMode：使用 ReactiveGenerationLoop
```

API body 增加：

```json
{
  "mode": "scene"
}
```

默认策略建议：V3.0 初期默认仍使用 chapterMode，用户手动选择 sceneMode。稳定后可将复杂章节自动切 sceneMode。

自动选择 sceneMode 条件可选：章节大纲包含大战、拍卖、秘境、大比、反转、多人对峙；预期字数 > 3000；张力目标 > 75；模板命中复杂结构。

---

## 11. API 设计

### Scene Plan

```http
POST /api/projects/:id/chapters/:chapterNo/scenes/plan
GET /api/projects/:id/chapters/:chapterNo/scenes/plans
```

### Scene Draft

```http
POST /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/generate
GET /api/projects/:id/chapters/:chapterNo/scenes/drafts
GET /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo
```

### Scene Validation

```http
POST /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validate
GET /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validations
```

### Scene Repair

```http
POST /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repair
GET /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repairs
```

### Scene Loop

```http
POST /api/projects/:id/chapters/:chapterNo/scenes/generate-loop
GET /api/projects/:id/chapters/:chapterNo/scenes/loop-runs
GET /api/projects/:id/chapters/:chapterNo/scenes/loop-runs/:loopRunId
```

### Chapter Composition

```http
POST /api/projects/:id/chapters/:chapterNo/scenes/compose
GET /api/projects/:id/chapters/:chapterNo/scenes/composition
```

---

## 12. 日志 stage

新增：

```text
SCENE_PLAN
SCENE_CONTEXT_BUILD
SCENE_WRITE
SCENE_VALIDATE
SCENE_REPAIR
SCENE_STATE_PATCH
SCENE_COMPOSE
REACTIVE_GENERATION_LOOP
```


---

# 04-V3.0前端交互设计.md

# V3.0 前端交互设计

## 1. 前端升级目标

V3.0 前端要支持场景级生成、查看和调试。但默认用户仍然可以使用简单的“生成下一章”按钮。

场景级能力主要作为复杂章节生成模式、质量调试模式、场景修复模式、高级创作模式。

---

## 2. 章节页升级

路由：

```text
/projects/[id]/chapters/[chapterNo]
```

新增区域：

```text
生成模式选择
场景队列
场景详情
场景校验结果
场景修复记录
章节合成结果
```

### 生成模式选择

按钮：

```text
普通生成
场景级生成
```

说明：

```text
普通生成：一次性生成整章
场景级生成：先拆分场景，再逐场景生成、校验和修复，适合复杂章节
```

---

## 3. 场景队列视图

每个场景展示：

```text
场景编号
场景标题
场景类型
场景目标
主要人物
地点
冲突
张力目标
状态
是否需要修复
```

状态标签：

```text
已规划
生成中
已生成
校验中
已校验
修复中
已修复
失败
已合成
```

---

## 4. 场景详情视图

点击某个场景，展示：

```text
ScenePlan
SceneDraft 正文
SceneValidation 校验结果
SceneRepair 修复记录
SceneStatePatch 状态变化
```

---

## 5. 场景校验结果展示

展示维度：

```text
总分
目标达成
一致性
人物
冲突
节奏
张力
钩子
问题列表
修复建议
是否需要修复
```

---

## 6. 场景修复交互

按钮：

```text
修复当前场景
重新校验
查看修复前后对比
接受修复版
```

V3.0 自动循环中会自动修复，但前端也要允许用户手动触发。

---

## 7. 章节合成视图

所有场景完成后，展示：

```text
合成章节正文
场景列表
过渡说明
合成说明
字数统计
```

按钮：

```text
接受为章节正文
重新合成
继续自检
```

---

## 8. 场景循环运行记录

新增面板：

```text
本次运行状态
总场景数
已完成场景
修复场景数
失败场景数
开始时间
结束时间
错误信息
```

---

## 9. 项目详情页升级

项目详情页可新增 Tab：

```text
场景生成记录
```

展示最近章节的：

```text
loopRunId
chapterNo
totalScenes
completedScenes
repairedScenes
status
```

---

## 10. 用户体验原则

### 不增加普通用户复杂度

默认仍显示：

```text
生成下一章
```

场景级生成作为高级选项：

```text
使用场景级生成
```

### 场景级生成要可解释

用户应能看到：

```text
为什么拆成这些场景
哪个场景有问题
系统修复了什么
最终章节由哪些场景合成
```

### 失败可恢复

如果第 4 个场景失败，不应该丢掉前 3 个场景。

允许：

```text
重试失败场景
跳过失败场景
重新规划本章
重新合成已有场景
```

---

## 11. 前端 API 调用顺序

### 手动场景生成

```text
1. POST scenes/plan
2. GET scenes/plans
3. POST scenes/:sceneNo/generate
4. POST scenes/:sceneNo/validate
5. 如果需要，POST scenes/:sceneNo/repair
6. POST scenes/compose
```

### 自动场景循环

```text
POST scenes/generate-loop
  ↓
轮询 GET loop-runs/:loopRunId
  ↓
完成后 GET composition
```

V3.0 初期如果后端是同步执行，也可以直接返回结果。

---

## 12. 前端验收

```text
1. 章节页可以选择场景级生成
2. 可以查看 ScenePlan 列表
3. 可以查看每个 SceneDraft
4. 可以查看 SceneValidation
5. 可以查看 SceneRepair 前后对比
6. 可以查看 SceneStatePatch
7. 可以合成章节
8. 可以从场景合成结果继续进入 V2.5 自检和润色流程
9. 场景循环失败时可以查看错误和重试
```


---

# 05-V3.0场景循环与Prompt设计.md

# V3.0 场景循环与 Prompt 设计

## 1. 场景循环总体流程

```text
ChapterContextV25
  ↓
ScenePlanner Prompt
  ↓
ScenePlan[]
  ↓
For each ScenePlan:
    SceneContextBuilder
      ↓
    SceneWriter Prompt
      ↓
    SceneDraft
      ↓
    SceneValidator Prompt
      ↓
    if needsRepair:
      SceneRepair Prompt
      ↓
      SceneValidator Prompt
      ↓
    SceneStatePatch Prompt
      ↓
    Apply patch to LiveStateCache
  ↓
ChapterComposer Prompt
  ↓
NovelChapter.content
```

---

## 2. ScenePlanner Prompt

```text
你是长篇网文小说的场景规划师。请基于当前章节大纲、长篇状态、题材规则、写作模板、张力曲线和经验规则，把当前章节拆分为 3-7 个场景。

要求：
1. 每个场景必须有明确目标。
2. 场景之间必须有因果递进。
3. 必须覆盖章节大纲中的主要事件。
4. 必须安排冲突触发、升级、释放和结尾钩子。
5. 不能提前回收不该回收的伏笔。
6. 不得改变人物当前状态和世界观规则。
7. 输出 JSON，不要输出额外解释。

【章节大纲】
{{currentOutline}}

【TemporalState】
{{temporalState}}

【最近事件】
{{importantEvents}}

【人物当前状态】
{{characterStates}}

【活跃伏笔】
{{activeForeshadowing}}

【题材规则】
{{genreRules}}

【写作模板】
{{writingTemplates}}

【张力分析】
{{tensionAnalysis}}

请输出：
{
  "scenes": [
    {
      "sceneNo": 1,
      "sceneTitle": "",
      "sceneType": "SETUP|CONFLICT|ESCALATION|ACTION|REVEAL|COOL_POINT|TRANSITION|EMOTION|HOOK",
      "sceneGoal": "",
      "location": "",
      "characters": [],
      "conflict": "",
      "tensionTarget": 0,
      "coolPointTarget": 0,
      "hookRequirement": "",
      "requiredEvents": [],
      "requiredStateChanges": [],
      "relatedTemplates": [],
      "relatedForeshadowing": []
    }
  ]
}
```

---

## 3. SceneWriter Prompt

```text
你是长篇网文小说场景写手。请根据当前场景计划和上下文，生成一个完整场景正文。

要求：
1. 只写当前场景，不要写完整章节。
2. 必须完成 sceneGoal。
3. 必须体现 conflict。
4. 必须符合 tensionTarget 和 coolPointTarget。
5. 必须与上一场景自然衔接。
6. 必须遵守人物状态、世界观规则和用户约束。
7. 不要重复前面场景已经写过的内容。
8. 输出正文，不要输出分析。

【当前场景计划】
{{scenePlan}}

【上一场景摘要】
{{previousSceneSummary}}

【已完成场景状态变化】
{{appliedScenePatches}}

【TemporalState】
{{temporalState}}

【相关人物状态】
{{relatedCharacterStates}}

【相关事件】
{{relatedEvents}}

【活跃伏笔】
{{activeForeshadowing}}

【命中模板】
{{writingTemplates}}

【风格语料】
{{styleCorpus}}

【用户约束】
{{constraints}}

请生成当前场景正文。
```

---

## 4. SceneValidator Prompt

```text
你是长篇网文小说场景校验编辑。请检查当前场景是否符合场景计划、长篇状态、人物状态和章节目标。

评分范围 0-100。

检查维度：
1. sceneGoal 是否达成
2. 人物行为是否一致
3. 世界观和力量体系是否冲突
4. 冲突是否足够清晰
5. 节奏是否拖沓
6. 张力是否达到目标
7. 爽点是否达到目标
8. 是否与上一场景自然衔接
9. 是否破坏伏笔
10. 是否需要局部修复

【场景计划】
{{scenePlan}}

【场景正文】
{{sceneDraft}}

【上一场景摘要】
{{previousSceneSummary}}

【TemporalState】
{{temporalState}}

【人物状态】
{{characterStates}}

【活跃伏笔】
{{activeForeshadowing}}

请输出 JSON：
{
  "overallScore": 0,
  "goalAchieved": true,
  "consistencyScore": 0,
  "characterScore": 0,
  "conflictScore": 0,
  "rhythmScore": 0,
  "tensionScore": 0,
  "hookScore": 0,
  "problems": [
    {
      "type": "",
      "severity": "low|medium|high",
      "description": "",
      "suggestion": ""
    }
  ],
  "suggestions": [],
  "needsRepair": false,
  "repairInstructions": ""
}
```

---

## 5. SceneRepair Prompt

```text
你是长篇网文小说局部修复编辑。请根据校验结果修复当前场景。

修复要求：
1. 不改变场景核心事件结果。
2. 不改变章节大纲目标。
3. 不破坏人物状态和世界观。
4. 优先解决 high severity 问题。
5. 保持原文风格。
6. 只输出修复后的场景正文，不要输出解释。

【场景计划】
{{scenePlan}}

【原场景正文】
{{sceneDraft}}

【校验问题】
{{validationProblems}}

【修复指令】
{{repairInstructions}}

【TemporalState】
{{temporalState}}

【人物状态】
{{characterStates}}

请输出修复后的场景正文。
```

---

## 6. SceneStatePatch Prompt

```text
你是长篇小说场景状态提取器。请从当前场景正文中提取状态变化。

只提取对后续创作有影响的变化。

【场景正文】
{{sceneDraft}}

【场景计划】
{{scenePlan}}

请输出 JSON：
{
  "characterChanges": [],
  "locationChanges": [],
  "conflictChanges": [],
  "foreshadowingChanges": [],
  "itemChanges": [],
  "powerChanges": [],
  "relationshipChanges": [],
  "eventCandidates": []
}
```

---

## 7. ChapterComposer Prompt

```text
你是长篇网文小说章节合成编辑。请将多个场景正文合成为一章完整正文。

要求：
1. 保持场景顺序。
2. 补充自然过渡。
3. 删除重复信息。
4. 统一语言风格。
5. 保留每个场景的核心事件。
6. 强化章节开头和结尾钩子。
7. 不引入新的剧情结果。
8. 输出完整章节正文，不要输出分析。

【章节大纲】
{{currentOutline}}

【场景正文列表】
{{sceneDrafts}}

【场景状态变化】
{{sceneStatePatches}}

【风格要求】
{{styleCorpus}}

请输出完整章节正文。
```

---

## 8. 场景循环参数建议

```text
minScenes = 3
maxScenes = 7
maxRepairRounds = 2
validationPassScore = 75
hardFailSeverity = high
```

---

## 9. Mock 模式要求

Mock 模式必须支持：

```text
ScenePlan 3-5 个场景
SceneDraft 场景正文
SceneValidation 评分
SceneRepair 修复版本
SceneStatePatch 状态变化
ChapterComposition 合成章节
ReactiveGenerationLoop 完整结果
```


---

# 06-V3.0迁移计划与测试验收.md

# V3.0 迁移计划与测试验收

## 1. 迁移目标

V3.0 是新增场景级生成能力，不应破坏 V2.5 的章节级生成。

迁移要求：

```text
旧项目可以继续使用普通章节生成
新项目可以选择场景级生成
已有章节不需要强制拆分场景
只有新生成的场景级章节才产生 ScenePlan、SceneDraft 等数据
```

---

## 2. 数据库迁移

### 新增模型

```text
ScenePlan
SceneDraft
SceneValidation
SceneRepair
SceneStatePatch
SceneLoopRun
ChapterComposition
```

### 迁移命令

```bash
npx prisma migrate dev --name add_scene_generation_v30
npx prisma generate
```

---

## 3. 开发阶段

### 阶段一：数据模型和基础 CRUD

```text
1. 修改 Prisma schema
2. 生成迁移
3. 实现场景相关 Repository
4. 新增基础查询 API
```

### 阶段二：场景规划和生成

```text
1. 实现 ScenePlanner
2. 实现 SceneContextBuilder
3. 实现 SceneWriter
4. 支持手动生成单个场景
```

### 阶段三：校验和修复

```text
1. 实现 SceneValidator
2. 实现 SceneRepairEngine
3. 修复后重新校验
4. 记录 SceneRepair
```

### 阶段四：状态补丁和章节合成

```text
1. 实现 SceneStateUpdater
2. 写入 SceneStatePatch
3. 应用到 LiveStateCache
4. 实现 ChapterComposer
5. 合成后写入 NovelChapter
```

### 阶段五：反应式循环

```text
1. 实现 ReactiveGenerationLoop
2. 支持完整章节场景生成
3. ChapterGenerator 支持 sceneMode
4. 与 V2.5 Review / Polish / MemoryPipeline 串联
```

### 阶段六：前端、Mock、测试、文档

```text
1. 前端场景队列
2. 场景详情
3. 校验和修复 UI
4. Mock 模式
5. 单元测试和集成测试
6. README 更新
```

---

## 4. 测试设计

### 单元测试

```text
ScenePlanner 能生成 3-7 个 ScenePlan
SceneContextBuilder 能构建场景上下文
SceneWriter 能生成 SceneDraft
SceneValidator 能生成 SceneValidation
SceneRepairEngine 能修复问题场景
SceneStateUpdater 能提取状态补丁
ChapterComposer 能合成章节
```

### 集成测试

```text
创建项目
生成到第 N 章大纲
使用 sceneMode 生成章节
验证 ScenePlan 创建
验证每个 SceneDraft 创建
验证每个 SceneValidation 创建
验证需要修复的场景产生 SceneRepair
验证 SceneStatePatch 创建
验证 ChapterComposition 创建
验证 NovelChapter 写入
验证后续自检、经验评估、润色、接受流程正常
```

### 回退测试

```text
ScenePlanner 失败时不影响普通生成
SceneWriter 某个场景失败时可以重试
SceneRepair 失败时保留原 SceneDraft
ChapterComposer 失败时保留所有场景草稿
sceneMode 失败不破坏原章节
```

---

## 5. 手动验收清单

```text
1. 章节页可以选择场景级生成
2. 系统能把一章拆成多个场景
3. 可以查看每个场景计划
4. 可以查看每个场景正文
5. 可以查看每个场景校验结果
6. 系统能自动修复低质量场景
7. 可以查看修复前后对比
8. 所有场景完成后可以合成章节
9. 合成章节可以继续走自检、经验评估、润色
10. 普通章节生成仍然可用
```

---

## 6. V3.0 发布标准

```text
1. 场景级生成完整可用
2. 普通章节生成不受影响
3. 场景规划、生成、校验、修复、状态补丁、合成全链路可追踪
4. Mock 模式支持完整场景循环
5. 前端可以查看和调试场景级生成过程
6. 核心测试通过
7. README 更新
```


---

# 07-Codex开发提示词.md

# Codex 开发提示词：Novel Agent V2 从 V2.5 升级到 V3.0

下面提示词可直接交给 Codex 使用。

---

## 主提示词

```text
当前项目是 Novel Agent V2。V2.5 已经实现完成，现在需要开发 V3.0。

V2.5 已完成：
1. KnowledgeEntry 知识库
2. GenreRule 题材规则库
3. WritingTemplate 写作模板库
4. StyleCorpus 风格语料库
5. ExperienceRule 经验规则库
6. ExperienceEvaluation 经验评估
7. TensionCurvePoint 张力曲线
8. RetrievalService 检索增强
9. ContextBuilder 2.5
10. ReviewGenerator 2.5
11. PolishGenerator 2.5
12. 创作分析报告

现在开发 V3.0：场景级反应式生成版。

V3.0 核心目标：
把章节生成从“整章一次性生成”升级为“场景规划 → 场景生成 → 场景校验 → 局部修复 → 状态更新 → 章节合成”的反应式生成循环。

请注意：
不要开发 V3.5 的 Patch Agent、Branch 多分支世界线、多人协作、自然语言任意修改、多模式调度。
不要破坏 V2.5 的整章生成能力。
V3.0 必须同时支持 chapterMode 和 sceneMode。
默认可以继续使用 chapterMode，sceneMode 作为复杂章节生成模式。

一、数据库模型
在 Prisma schema 中新增：
1. ScenePlan
2. SceneDraft
3. SceneValidation
4. SceneRepair
5. SceneStatePatch
6. SceneLoopRun
7. ChapterComposition

要求：
- 不删除 V2.5 已有模型
- ScenePlan 按 projectId + chapterNo + sceneNo 唯一
- SceneDraft 关联 ScenePlan
- SceneValidation 关联 SceneDraft
- SceneRepair 关联 SceneDraft
- SceneStatePatch 记录场景造成的状态变化
- SceneLoopRun 记录一次场景级章节生成运行
- ChapterComposition 记录多个场景合成章节的结果

二、后端服务
新增目录：
apps/api/src/services/scene/

新增服务：
1. ScenePlanner
2. SceneContextBuilder
3. SceneWriter
4. SceneValidator
5. SceneRepairEngine
6. SceneStateUpdater
7. ChapterComposer
8. ReactiveGenerationLoop
9. SceneDebugService，可选

职责：
- ScenePlanner：基于章节大纲、ContextBuilder 2.5、张力曲线、模板和经验规则，把章节拆成 3-7 个场景
- SceneContextBuilder：为单个场景构建上下文
- SceneWriter：生成单个场景正文
- SceneValidator：校验场景目标、人物一致性、冲突、节奏、张力、钩子
- SceneRepairEngine：对低分或有严重问题的场景做局部修复
- SceneStateUpdater：从场景中提取状态变化，写入 SceneStatePatch，并更新 LiveStateCache
- ChapterComposer：将多个场景合成为完整章节
- ReactiveGenerationLoop：串联完整场景级生成流程

三、ReactiveGenerationLoop 流程
实现 generateChapterByScenes(projectId, chapterNo, options)：

1. 创建 SceneLoopRun
2. 调用 ScenePlanner 生成 ScenePlan
3. 按 sceneNo 排序
4. 对每个 ScenePlan：
   a. SceneWriter 生成 SceneDraft
   b. SceneValidator 校验
   c. 如果 needsRepair，则调用 SceneRepairEngine
   d. 修复后重新校验
   e. SceneStateUpdater 提取 SceneStatePatch
   f. 将 SceneStatePatch 应用到 LiveStateCache
5. 所有场景完成后，ChapterComposer 合成章节
6. 将合成正文写入 NovelChapter.content
7. 创建 ChapterVersion
8. 更新 SceneLoopRun 状态
9. 返回 ReactiveGenerationResult

参数：
- maxRepairRounds 默认 2
- validationPassScore 默认 75
- minScenes 默认 3
- maxScenes 默认 7

四、ChapterGenerator 改造
保留 V2.5 原有整章生成。
新增 mode 参数：

{
  "mode": "chapter" | "scene"
}

- mode=chapter：使用原 V2.5 整章生成
- mode=scene：使用 ReactiveGenerationLoop
- 不传 mode 时默认 chapter

五、API
新增以下 API：

Scene Plan:
POST /api/projects/:id/chapters/:chapterNo/scenes/plan
GET /api/projects/:id/chapters/:chapterNo/scenes/plans

Scene Draft:
POST /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/generate
GET /api/projects/:id/chapters/:chapterNo/scenes/drafts
GET /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo

Scene Validation:
POST /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validate
GET /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/validations

Scene Repair:
POST /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repair
GET /api/projects/:id/chapters/:chapterNo/scenes/:sceneNo/repairs

Scene Loop:
POST /api/projects/:id/chapters/:chapterNo/scenes/generate-loop
GET /api/projects/:id/chapters/:chapterNo/scenes/loop-runs
GET /api/projects/:id/chapters/:chapterNo/scenes/loop-runs/:loopRunId

Chapter Composition:
POST /api/projects/:id/chapters/:chapterNo/scenes/compose
GET /api/projects/:id/chapters/:chapterNo/scenes/composition

六、Prompt
新增 Prompt：
1. scene-planner.prompt
2. scene-writer.prompt
3. scene-validator.prompt
4. scene-repair.prompt
5. scene-state-patch.prompt
6. chapter-composer.prompt

输出尽量 JSON 化，解析失败要有修复和重试机制。

七、前端
升级章节页：
1. 增加生成模式选择：普通生成 / 场景级生成
2. 增加场景队列视图
3. 展示 ScenePlan 列表
4. 展示 SceneDraft 正文
5. 展示 SceneValidation 校验结果
6. 展示 SceneRepair 修复记录和前后对比
7. 展示 SceneStatePatch 状态变化
8. 展示 SceneLoopRun 运行状态
9. 展示 ChapterComposition 合成章节
10. 合成章节后可以继续进入 V2.5 自检、经验评估、润色、接受流程

八、Mock 模式
Mock 模式必须支持：
1. ScenePlan 3-5 个场景
2. SceneDraft 场景正文
3. SceneValidation 场景校验
4. SceneRepair 修复版
5. SceneStatePatch 状态变化
6. ChapterComposition 合成章节
7. ReactiveGenerationLoop 完整结果

九、测试
补充测试：
1. ScenePlanner 测试
2. SceneContextBuilder 测试
3. SceneWriter 测试
4. SceneValidator 测试
5. SceneRepairEngine 测试
6. SceneStateUpdater 测试
7. ChapterComposer 测试
8. ReactiveGenerationLoop 集成测试
9. ChapterGenerator mode=scene 测试
10. chapterMode 不受影响测试

十、验收标准
1. 章节页可以选择场景级生成
2. 系统能把章节拆成 3-7 个场景
3. 每个场景可以生成正文
4. 每个场景可以自动校验
5. 低质量场景可以自动修复
6. 修复后可以重新校验
7. 每个场景可以生成 SceneStatePatch
8. 所有场景可以合成为完整章节
9. 合成章节可以继续走 V2.5 自检、经验评估、润色、接受流程
10. 原普通章节生成不受影响
```
