# Novel Agent V2 — V1.0 到 V1.5 完整实施方案



---

# 01. V1.5 版本目标与范围

## 1. 当前基础

V1.0 已完成：

```text
创建项目 → 生成创意 → 选择创意 → 生成世界观 → 生成人物 → 生成大纲
→ 生成第一章 → 自检 → 润色 → 接受优化版 → READY_FOR_NEXT_CHAPTER
```

V1.5 从 `READY_FOR_NEXT_CHAPTER` 开始，解决“继续写”的问题。

## 2. V1.5 一句话目标

> 在不引入 V2.0 重型 Temporal State 的前提下，通过章节摘要、故事事件、人物状态、伏笔记录和 ContextBuilder 1.5，让系统可以稳定连续生成多章小说正文。

## 3. V1.5 必做能力

### 3.1 继续生成下一章

新增：

```http
POST /api/projects/:id/chapters/next
```

流程：

```text
检查项目状态 READY_FOR_NEXT_CHAPTER
  ↓
计算下一章 chapterNo
  ↓
读取对应章节大纲
  ↓
构建连续章节上下文
  ↓
生成正文
  ↓
自动自检
  ↓
自动润色
  ↓
等待用户接受优化版
```

### 3.2 批量生成章节

新增：

```http
POST /api/projects/:id/chapters/batch
```

请求：

```json
{
  "count": 3,
  "autoAcceptPolished": true
}
```

限制：

```text
count 只允许 1、3、5
```

批量生成建议默认要求 `autoAcceptPolished=true`，否则不能继续下一章。

### 3.3 章节后处理

每章被接受后自动执行：

```text
生成章节摘要 ChapterSummary
提取故事事件 StoryEvent
更新人物状态 CharacterState
记录或回收伏笔 ForeshadowingItem
```

### 3.4 故事状态查看

项目详情页新增：

```text
章节摘要 Tab
故事事件 Tab
人物状态 Tab
伏笔管理 Tab
```

## 4. V1.5 不做内容

V1.5 不做：

```text
完整 Temporal State
Live State Cache
State Snapshot
RAG 知识库
向量检索
图数据库
剧情张力曲线
场景级生成
Patch Engine
Branch 分支世界线
多人协作
```

这些放到 V2.0+。

## 5. V1.5 验收目标

```text
1. 接受第一章后可以生成第二章。
2. 第二章能使用第二章大纲。
3. 第二章能引用第一章摘要和上一章结尾。
4. 接受第二章后自动生成摘要、事件、人物状态、伏笔。
5. 可以连续生成多章。
6. 支持批量生成 1/3/5 章。
7. 项目详情页可查看章节摘要、故事事件、人物状态、伏笔。
8. Mock 模式可完整演示。
```


---

# 02. V1.5 数据库与状态机设计

## 1. 新增数据模型

V1.5 在 V1.0 已有模型基础上新增 4 个模型：

```text
ChapterSummary      章节摘要
StoryEvent          故事事件
CharacterState      人物状态
ForeshadowingItem   伏笔记录
```

可选新增：

```text
ChapterGenerationJob 批量生成任务
```

## 2. ChapterSummary

用途：保存每章最终稿被接受后的摘要，服务后续生成上下文。

```prisma
model ChapterSummary {
  id                    String   @id @default(cuid())
  projectId             String
  chapterNo             Int
  title                 String?
  summary               String   @db.Text
  keyEvents             Json?
  characterChanges      Json?
  newClues              Json?
  newForeshadowing      Json?
  resolvedForeshadowing Json?
  unresolvedConflicts   Json?
  nextChapterHint       String?  @db.Text
  rawResponse           String?  @db.Text
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  project               NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([projectId, chapterNo])
  @@index([projectId])
  @@index([projectId, chapterNo])
}
```

## 3. StoryEvent

用途：结构化记录已经发生的重要事件，避免重复和遗忘。

```prisma
model StoryEvent {
  id                 String   @id @default(cuid())
  projectId          String
  chapterNo          Int
  eventType          String
  title              String
  description        String   @db.Text
  involvedCharacters Json?
  location           String?
  cause              String?  @db.Text
  consequence        String?  @db.Text
  importance         Int      @default(3)
  isResolved         Boolean  @default(false)
  rawResponse        String?  @db.Text
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([projectId, chapterNo])
  @@index([projectId, eventType])
  @@index([projectId, importance])
}
```

事件类型建议：

```text
CONFLICT / BATTLE / DISCOVERY / UPGRADE / RELATIONSHIP
FORESHADOWING / REVEAL / LOCATION / FACTION / ITEM / DECISION / OTHER
```

## 4. CharacterState

用途：按章节记录人物最新状态，解决连续生成中人物位置、目标、伤势、关系遗忘问题。

```prisma
model CharacterState {
  id                String   @id @default(cuid())
  projectId         String
  characterId       String?
  characterName     String
  chapterNo         Int
  location          String?
  physicalStatus    String?  @db.Text
  powerLevel        String?
  currentGoal       String?  @db.Text
  emotionalState    String?
  relationshipState Json?
  knownSecrets      Json?
  injuriesOrLimits  Json?
  recentActions     Json?
  rawResponse       String?  @db.Text
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  project           NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([projectId, chapterNo])
  @@index([projectId, characterName])
}
```

策略：采用“追加快照”。每章接受后，为本章涉及或发生变化的人物新增状态记录。查询当前状态时取每个角色最新 chapterNo。

## 5. ForeshadowingItem

用途：记录新增伏笔、未回收伏笔和已回收伏笔。

```prisma
model ForeshadowingItem {
  id                       String   @id @default(cuid())
  projectId                String
  createdChapterNo         Int
  resolvedChapterNo        Int?
  content                  String   @db.Text
  purpose                  String?  @db.Text
  relatedCharacters        Json?
  relatedEvents            Json?
  expectedResolveChapterNo Int?
  importance               Int      @default(3)
  status                   String   @default("OPEN")
  rawResponse              String?  @db.Text
  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  project                  NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([projectId, status])
  @@index([projectId, createdChapterNo])
}
```

status：

```text
OPEN / RESOLVED / ABANDONED
```

## 6. NovelProject 建议字段

建议新增：

```prisma
lastGeneratedChapterNo Int? @default(1)
lastAcceptedChapterNo  Int? @default(1)
```

如果不想改 NovelProject，也可以每次通过 NovelChapter 查询 max(chapterNo)。

## 7. 状态机扩展

V1.5 推荐新增状态：

```text
CHAPTER_POST_PROCESSING
CHAPTER_POST_PROCESSED
BATCH_GENERATING
```

接受优化版后的状态流转：

```text
CHAPTER_POLISHED
  ↓ 用户接受
CHAPTER_POST_PROCESSING
  ↓ 生成摘要 / 事件 / 人物状态 / 伏笔
READY_FOR_NEXT_CHAPTER
```

## 8. 状态前置校验

| 操作 | 允许状态 |
|---|---|
| 继续生成下一章 | READY_FOR_NEXT_CHAPTER |
| 批量生成章节 | READY_FOR_NEXT_CHAPTER |
| 章节后处理 | CHAPTER_POLISHED / CHAPTER_POST_PROCESSING / READY_FOR_NEXT_CHAPTER |
| 查询摘要/事件/人物状态/伏笔 | 不限制 |

## 9. Migration

```bash
npx prisma migrate dev --name add_v15_continuation_models
npx prisma generate
```


---

# 03. V1.5 后端服务与 API 设计

## 1. 新增/升级模块

```text
NovelOrchestrator       升级
ContextBuilder          升级到 1.5
ChapterSummaryGenerator 新增
StoryEventExtractor     新增
CharacterStateUpdater   新增
ForeshadowingTracker    新增
ContinuationService     新增，可选
相关 Repository         新增
相关 Routes             新增
```

## 2. 新增 Repository

### 2.1 ChapterSummaryRepository

```ts
class ChapterSummaryRepository {
  findByProjectAndChapter(projectId: string, chapterNo: number)
  findRecentByProject(projectId: string, limit = 3)
  upsert(projectId: string, chapterNo: number, data: ChapterSummaryData)
}
```

### 2.2 StoryEventRepository

```ts
class StoryEventRepository {
  findByProject(projectId: string, filters?: EventFilters)
  findImportantByProject(projectId: string, minImportance = 3, limit = 20)
  findByChapter(projectId: string, chapterNo: number)
  createMany(projectId: string, chapterNo: number, events: StoryEventData[])
}
```

### 2.3 CharacterStateRepository

```ts
class CharacterStateRepository {
  findLatestStates(projectId: string)
  findByCharacter(projectId: string, characterName: string)
  findByChapter(projectId: string, chapterNo: number)
  createMany(projectId: string, chapterNo: number, states: CharacterStateData[])
}
```

### 2.4 ForeshadowingRepository

```ts
class ForeshadowingRepository {
  findOpenByProject(projectId: string)
  findByProject(projectId: string, filters?: ForeshadowingFilters)
  findByChapter(projectId: string, chapterNo: number)
  createMany(projectId: string, chapterNo: number, items: ForeshadowingData[])
  markResolved(projectId: string, itemId: string, resolvedChapterNo: number)
}
```

## 3. 新增 Generator

### 3.1 ChapterSummaryGenerator

输入：

```ts
{
  project,
  chapter,
  outline,
  finalContent,
  previousSummary
}
```

输出：

```ts
{
  summary,
  keyEvents,
  characterChanges,
  newClues,
  newForeshadowing,
  resolvedForeshadowing,
  unresolvedConflicts,
  nextChapterHint
}
```

### 3.2 StoryEventExtractor

输出：

```ts
{
  events: [
    {
      eventType,
      title,
      description,
      involvedCharacters,
      location,
      cause,
      consequence,
      importance
    }
  ]
}
```

### 3.3 CharacterStateUpdater

输出：

```ts
{
  states: [
    {
      characterName,
      location,
      physicalStatus,
      powerLevel,
      currentGoal,
      emotionalState,
      relationshipState,
      knownSecrets,
      injuriesOrLimits,
      recentActions
    }
  ]
}
```

### 3.4 ForeshadowingTracker

输出：

```ts
{
  newItems: [
    {
      content,
      purpose,
      relatedCharacters,
      expectedResolveChapterNo,
      importance
    }
  ],
  resolvedItems: [
    {
      id,
      content,
      reason
    }
  ]
}
```

所有 Generator 必须：

```text
使用 LLMClient
使用 PromptService
写 AiGenerationLog
使用 JSON 解析/修复
支持 Mock 返回
```

## 4. NovelOrchestrator 升级

新增方法：

```ts
async generateNextChapter(projectId: string): Promise<NovelChapter>

async batchGenerateChapters(
  projectId: string,
  count: 1 | 3 | 5,
  autoAcceptPolished: boolean
): Promise<NovelChapter[]>

async postProcessAcceptedChapter(
  projectId: string,
  chapterNo: number
): Promise<void>

async generateChapterSummary(projectId: string, chapterNo: number)
async extractStoryEvents(projectId: string, chapterNo: number)
async updateCharacterStates(projectId: string, chapterNo: number)
async trackForeshadowing(projectId: string, chapterNo: number)
```

### 4.1 generateNextChapter 流程

```text
读取项目
校验 READY_FOR_NEXT_CHAPTER
计算 nextChapterNo
读取 nextChapterNo 对应大纲
构建 buildContinuationChapterContext
更新状态 CHAPTER_GENERATING
调用 ChapterGenerator
更新状态 CHAPTER_GENERATED
调用 reviewChapter
调用 polishChapter
返回章节
```

默认不自动接受优化版。

### 4.2 batchGenerateChapters 流程

```text
校验 count in [1,3,5]
校验项目 READY_FOR_NEXT_CHAPTER
循环 count 次：
  generateNextChapter
  如果 autoAcceptPolished=true：
    acceptChapter
    postProcessAcceptedChapter
  否则第一章生成后停止，因为状态不是 READY_FOR_NEXT_CHAPTER
```

建议前端批量生成时强制 `autoAcceptPolished=true`。

### 4.3 acceptChapter 改造

V1.0：

```text
接受优化版 → READY_FOR_NEXT_CHAPTER
```

V1.5：

```text
接受优化版
  ↓
写 final_content
  ↓
CHAPTER_POST_PROCESSING
  ↓
postProcessAcceptedChapter
  ↓
READY_FOR_NEXT_CHAPTER
```

如果后处理失败：

```text
final_content 保留
状态 FAILED 或 CHAPTER_POST_PROCESSING_FAILED
允许重试 post-process
```

## 5. 新增 API

### 5.1 继续生成下一章

```http
POST /api/projects/:id/chapters/next
```

响应：

```json
{
  "success": true,
  "data": {
    "chapterNo": 2,
    "status": "CHAPTER_POLISHED"
  }
}
```

### 5.2 批量生成章节

```http
POST /api/projects/:id/chapters/batch
```

请求：

```json
{
  "count": 3,
  "autoAcceptPolished": true
}
```

### 5.3 重试后处理

```http
POST /api/projects/:id/chapters/:chapterNo/post-process
```

### 5.4 查询章节摘要

```http
GET /api/projects/:id/summaries
GET /api/projects/:id/summaries/:chapterNo
```

### 5.5 查询故事事件

```http
GET /api/projects/:id/events
GET /api/projects/:id/events?chapterNo=2
GET /api/projects/:id/events?eventType=BATTLE
GET /api/projects/:id/events?importance=3
```

### 5.6 查询人物状态

```http
GET /api/projects/:id/character-states
GET /api/projects/:id/character-states?characterName=林玄
```

默认返回每个角色最新状态。

### 5.7 查询伏笔

```http
GET /api/projects/:id/foreshadowing
GET /api/projects/:id/foreshadowing?status=OPEN
```

## 6. ErrorCode 建议

新增：

```ts
OUTLINE_NOT_FOUND
CHAPTER_NOT_ACCEPTED
INVALID_BATCH_COUNT
POST_PROCESS_FAILED
```

## 7. Mock 模式

新增 stage：

```text
continuation_chapter
chapter_summary
story_event
character_state
foreshadowing
```

必须支持完整 V1.5 演示。


---

# 04. V1.5 前端页面与交互设计

## 1. 项目列表页升级

页面：`/projects`

新增展示：

```text
最后生成章节
最后接受章节
当前状态
未回收伏笔数量，可选
继续生成下一章按钮
```

按钮显示条件：

```ts
project.status === "READY_FOR_NEXT_CHAPTER"
```

点击：

```http
POST /api/projects/:id/chapters/next
```

成功后跳转：

```text
/projects/:id/chapters/:chapterNo
```

## 2. 章节页升级

页面：`/projects/:id/chapters/:chapterNo`

保留 V1.0：

```text
正文展示
自检展示
润色展示
原文/优化版对比
接受优化版
```

新增：

```text
上一章 / 下一章导航
章节下拉选择
继续生成下一章按钮
批量生成入口
后处理状态展示
后处理失败重试按钮
```

### 2.1 继续生成下一章

条件：

```text
项目状态 READY_FOR_NEXT_CHAPTER
当前章节为最后接受章节
```

### 2.2 批量生成

选项：

```text
生成 1 章
连续生成 3 章
连续生成 5 章
```

确认提示：

```text
批量生成会自动接受每章优化版并继续生成后续章节。是否继续？
```

调用：

```http
POST /api/projects/:id/chapters/batch
```

body：

```json
{
  "count": 3,
  "autoAcceptPolished": true
}
```

### 2.3 后处理状态

接受优化版后展示：

```text
正在生成章节摘要...
正在提取故事事件...
正在更新人物状态...
正在记录伏笔...
```

失败时：

```text
章节已接受，但故事状态更新失败。
按钮：重试后处理
```

调用：

```http
POST /api/projects/:id/chapters/:chapterNo/post-process
```

## 3. 项目详情页升级

页面：`/projects/:id`

新增 Tab：

```text
章节摘要
故事事件
人物状态
伏笔管理
```

### 3.1 章节摘要 Tab

API：

```http
GET /api/projects/:id/summaries
```

展示：

```text
章节号
章节标题
本章摘要
关键事件
人物变化
新增线索
新增伏笔
回收伏笔
未解决冲突
下一章衔接点
```

### 3.2 故事事件 Tab

API：

```http
GET /api/projects/:id/events
```

展示方式：时间线。

筛选：

```text
全部
按章节
按事件类型
按重要性
```

### 3.3 人物状态 Tab

API：

```http
GET /api/projects/:id/character-states
```

展示：

```text
角色名
当前位置
身体状态
能力等级
当前目标
情绪状态
关系状态
已知秘密
伤势/限制
最近行为
更新章节
```

### 3.4 伏笔管理 Tab

API：

```http
GET /api/projects/:id/foreshadowing
```

筛选：

```text
OPEN
RESOLVED
ABANDONED
全部
```

优先展示 OPEN 伏笔。

## 4. 设定与大纲页升级

页面：`/projects/:id/outline`

每章大纲卡片展示生成状态：

```text
未生成
已生成
已自检
已润色
已接受
```

增加：

```text
查看章节
生成本章
```

V1.5 暂不支持跳章生成，如果用户点击未来章节：

```text
为保证连续性，请按章节顺序生成。
```

## 5. 前端 API 封装

新增文件：

```text
apps/web/lib/api/continuation.ts
```

方法：

```ts
generateNextChapter(projectId)
batchGenerateChapters(projectId, count, autoAcceptPolished)
retryPostProcess(projectId, chapterNo)
getChapterSummaries(projectId)
getStoryEvents(projectId, filters)
getCharacterStates(projectId)
getForeshadowing(projectId, status)
```

## 6. 前端验收

```text
1. 项目列表可以继续生成下一章。
2. 章节页可以查看上一章/下一章。
3. 章节页可以批量生成 3/5 章。
4. 项目详情可以查看章节摘要。
5. 项目详情可以查看故事事件时间线。
6. 项目详情可以查看人物状态。
7. 项目详情可以查看 OPEN/RESOLVED 伏笔。
8. 后处理失败可以重试。
```


---

# 05. V1.5 上下文与 Prompt 设计

## 1. ContextBuilder 1.5

新增方法：

```ts
buildContinuationChapterContext(projectId: string, chapterNo: number)
```

返回：

```ts
type ContinuationChapterContext = {
  project
  selectedConcept
  worldSetting
  coreCharacters
  latestCharacterStates
  recentSummaries
  importantEvents
  openForeshadowing
  currentOutline
  previousChapterEnding
  constraints
}
```

## 2. 上下文裁剪策略

### 2.1 最近章节摘要

默认读取最近 3 章：

```text
chapterNo < 当前章节
order by chapterNo desc
limit 3
```

### 2.2 重要事件

默认读取：

```text
importance >= 3
limit 20
```

### 2.3 人物状态

默认读取每个主要角色最新状态。

优先级：

```text
当前章节大纲中提到的人物
最近 3 章出现的人物
主角
反派
重要配角
```

### 2.4 未回收伏笔

默认读取：

```text
status = OPEN
order by importance desc, createdChapterNo asc
limit 10
```

### 2.5 上一章结尾

从上一章 final_content / polished_content / content 末尾截取 800-1200 字。

## 3. 连续章节生成 Prompt

```text
你是资深长篇网文作者，正在续写一部长篇小说。

请严格根据【当前章节大纲】生成第 {{chapterNo}} 章正文，并保证与前文连续。

【小说信息】
{{project}}

【核心创意】
{{selectedConcept}}

【世界观规则】
{{worldSetting}}

【主要人物设定】
{{coreCharacters}}

【当前人物状态】
{{latestCharacterStates}}

【最近章节摘要】
{{recentSummaries}}

【重要历史事件】
{{importantEvents}}

【未回收伏笔】
{{openForeshadowing}}

【上一章结尾】
{{previousChapterEnding}}

【当前章节大纲】
{{currentOutline}}

【用户约束】
{{constraints}}

写作要求：
1. 严格延续上一章结尾，不要跳跃。
2. 不要重复已经发生过的事件。
3. 人物位置、状态、伤势、目标必须与当前人物状态一致。
4. 当前章节必须完成章节大纲中的目标。
5. 至少推进一个新的冲突或信息。
6. 可以自然引用未回收伏笔，但不要强行回收。
7. 结尾必须留下钩子。
8. 保持小说风格一致。
9. 不要输出解释，只输出章节标题和正文。
```

## 4. 章节摘要 Prompt

```text
你是小说编辑，请从章节最终正文中提取结构化摘要。

请只输出 JSON：

{
  "summary": "本章 300 字以内摘要",
  "keyEvents": ["关键事件1"],
  "characterChanges": [
    {
      "characterName": "角色名",
      "change": "变化"
    }
  ],
  "newClues": ["新线索"],
  "newForeshadowing": ["新增伏笔"],
  "resolvedForeshadowing": ["回收伏笔"],
  "unresolvedConflicts": ["未解决冲突"],
  "nextChapterHint": "下一章自然衔接点"
}
```

## 5. 故事事件提取 Prompt

```text
你是小说剧情结构编辑，请从章节最终正文中提取重要故事事件。

只输出 JSON：

{
  "events": [
    {
      "eventType": "CONFLICT",
      "title": "事件标题",
      "description": "事件描述",
      "involvedCharacters": ["角色1"],
      "location": "地点",
      "cause": "原因",
      "consequence": "结果",
      "importance": 3
    }
  ]
}
```

importance：

```text
1 普通事件
2 有影响
3 章节级重要事件
4 卷级重要事件
5 主线级关键事件
```

## 6. 人物状态更新 Prompt

```text
你是小说人物连续性编辑，请根据章节最终正文更新人物状态。

只输出 JSON：

{
  "states": [
    {
      "characterName": "角色名",
      "location": "当前地点",
      "physicalStatus": "身体状态",
      "powerLevel": "修为/能力",
      "currentGoal": "当前目标",
      "emotionalState": "情绪状态",
      "relationshipState": {
        "其他角色": "关系变化"
      },
      "knownSecrets": ["已知秘密"],
      "injuriesOrLimits": ["伤势或限制"],
      "recentActions": ["最近行为"]
    }
  ]
}
```

要求：

```text
只更新本章出现或状态明显变化的人物。
不要擅自改变未出现人物的状态。
```

## 7. 伏笔追踪 Prompt

```text
你是小说伏笔管理编辑，请识别本章新增伏笔和回收伏笔。

只输出 JSON：

{
  "newItems": [
    {
      "content": "新增伏笔内容",
      "purpose": "用途",
      "relatedCharacters": ["角色名"],
      "expectedResolveChapterNo": 10,
      "importance": 3
    }
  ],
  "resolvedItems": [
    {
      "id": "已有伏笔 id，可为空",
      "content": "回收的伏笔内容",
      "reason": "回收原因"
    }
  ]
}
```

## 8. 解析失败策略

```text
第一次解析失败：尝试 JSON 修复
第二次失败：重试 LLM
第三次失败：记录 AiGenerationLog 并抛错
```


---

# 06. V1.5 测试验收清单

## 1. 后端测试

### 1.1 正向流程

```text
创建项目
生成创意
选择创意
生成世界观
生成人物
生成大纲
生成第一章
自检第一章
润色第一章
接受第一章
生成第二章
自检第二章
润色第二章
接受第二章
```

断言：

```text
第二章 chapterNo = 2
第二章使用第 2 章大纲
第二章生成后有 review
第二章生成后有 polished_content
接受第二章后有 final_content
接受第二章后项目状态 READY_FOR_NEXT_CHAPTER
```

### 1.2 后处理测试

接受章节后断言：

```text
ChapterSummary 存在
StoryEvent 数量 >= 0
CharacterState 数量 >= 0
ForeshadowingItem 可生成或为空但不报错
```

### 1.3 批量生成测试

请求：

```json
{
  "count": 3,
  "autoAcceptPolished": true
}
```

断言：

```text
新增 3 章
每章有 final_content
每章有 ChapterSummary
项目状态最终 READY_FOR_NEXT_CHAPTER
```

### 1.4 非法状态测试

```text
INIT 调用 /chapters/next → INVALID_PROJECT_STATE
CHAPTER_POLISHED 调用 /chapters/next → INVALID_PROJECT_STATE
count=2 调用 /chapters/batch → BAD_REQUEST
无下一章大纲 → OUTLINE_NOT_FOUND
未接受章节调用 post-process → CHAPTER_NOT_ACCEPTED
```

## 2. ContextBuilder 测试

断言 `buildContinuationChapterContext` 返回：

```text
project
selectedConcept
worldSetting
coreCharacters
latestCharacterStates
recentSummaries
importantEvents
openForeshadowing
currentOutline
previousChapterEnding
constraints
```

## 3. 前端验收

```text
1. 项目列表显示最后章节进度。
2. READY_FOR_NEXT_CHAPTER 项目可以继续生成下一章。
3. 章节页可以上一章/下一章导航。
4. 章节页可以批量生成 3/5 章。
5. 项目详情页可以查看章节摘要。
6. 项目详情页可以查看故事事件。
7. 项目详情页可以查看人物状态。
8. 项目详情页可以查看伏笔。
9. 后处理失败可以重试。
```

## 4. Mock 模式验收

Mock 模式必须支持：

```text
continuation_chapter
chapter_summary
story_event
character_state
foreshadowing
```

并且可以完整演示：

```text
接受第一章 → 生成第二章 → 接受第二章 → 生成摘要/事件/状态/伏笔 → 批量生成 3 章
```

## 5. 发布检查

```text
[ ] migration 已执行
[ ] Prisma Client 已生成
[ ] 新 Repository 已实现
[ ] 新 Generator 已实现
[ ] NovelOrchestrator 已升级
[ ] ContextBuilder 1.5 已实现
[ ] 新 API Routes 已注册
[ ] 前端 Tab 已实现
[ ] Mock LLM 已补充
[ ] 测试通过
[ ] README 已更新
```


---

# 07. V1.0 → V1.5 Codex 开发提示词

## 主提示词

```text
当前项目是 Novel Agent V2，V1.0 已完成。现在开发 V1.5。

V1.5 的目标是从“首章闭环”升级为“连续章节生成”。不要开发 V2.0 Temporal State、RAG、知识库、Patch、Branch、多 Agent、场景级生成等能力。当前只做轻量连续生成。

必须实现：
1. 继续生成下一章。
2. 批量生成 1/3/5 章。
3. 每章接受后自动生成章节摘要 ChapterSummary。
4. 每章接受后自动提取故事事件 StoryEvent。
5. 每章接受后自动更新人物状态 CharacterState。
6. 每章接受后自动记录新增伏笔和回收伏笔 ForeshadowingItem。
7. ContextBuilder 升级到 1.5。
8. 项目详情页新增章节摘要、故事事件、人物状态、伏笔管理 Tab。
9. 章节页新增继续生成下一章、章节导航、批量生成、后处理状态展示。
10. 项目列表页展示最后章节进度。
11. Mock 模式支持 V1.5 全流程。
12. 补充核心测试。

要求基于 V1.0 现有架构扩展，不要推翻现有代码。
```

## 任务 1：数据库模型

```text
请新增 Prisma 模型：
- ChapterSummary
- StoryEvent
- CharacterState
- ForeshadowingItem

可选新增：
- ChapterGenerationJob

同时为 NovelProject 补充：
- lastGeneratedChapterNo
- lastAcceptedChapterNo

生成 migration：add_v15_continuation_models。
```

## 任务 2：Repository

```text
新增：
- ChapterSummaryRepository
- StoryEventRepository
- CharacterStateRepository
- ForeshadowingRepository

实现查询最近摘要、重要事件、最新人物状态、OPEN 伏笔等方法。
```

## 任务 3：Generator

```text
新增：
- ChapterSummaryGenerator
- StoryEventExtractor
- CharacterStateUpdater
- ForeshadowingTracker

要求：
- 输出结构化 JSON
- 使用 LLMClient
- 写 AiGenerationLog
- 支持 Mock
- 解析失败使用现有 JSON 修复/重试机制
```

## 任务 4：ContextBuilder 1.5

```text
新增 buildContinuationChapterContext(projectId, chapterNo)。

返回：
project、selectedConcept、worldSetting、coreCharacters、latestCharacterStates、recentSummaries、importantEvents、openForeshadowing、currentOutline、previousChapterEnding、constraints。

上下文裁剪：
- 最近摘要 3 章
- 重要事件 importance >= 3，最多 20 条
- OPEN 伏笔最多 10 条
- 上一章结尾截取 800-1200 字
```

## 任务 5：NovelOrchestrator 升级

```text
新增：
- generateNextChapter(projectId)
- batchGenerateChapters(projectId, count, autoAcceptPolished)
- postProcessAcceptedChapter(projectId, chapterNo)
- generateChapterSummary(projectId, chapterNo)
- extractStoryEvents(projectId, chapterNo)
- updateCharacterStates(projectId, chapterNo)
- trackForeshadowing(projectId, chapterNo)

规则：
- generateNextChapter 只允许 READY_FOR_NEXT_CHAPTER
- generateNextChapter 自动生成正文、自检、润色，但默认不自动接受
- batchGenerateChapters 支持 count=1/3/5
- batchGenerateChapters 建议 autoAcceptPolished=true
- acceptChapter 成功后触发 postProcessAcceptedChapter
```

## 任务 6：API Routes

```text
新增：
POST /api/projects/:id/chapters/next
POST /api/projects/:id/chapters/batch
POST /api/projects/:id/chapters/:chapterNo/post-process
GET /api/projects/:id/summaries
GET /api/projects/:id/summaries/:chapterNo
GET /api/projects/:id/events
GET /api/projects/:id/character-states
GET /api/projects/:id/foreshadowing
```

## 任务 7：前端升级

```text
项目列表页：
- 显示最后生成章节、最后接受章节
- READY_FOR_NEXT_CHAPTER 显示继续生成下一章

章节页：
- 上一章/下一章导航
- 章节选择下拉
- 继续生成下一章
- 批量生成 1/3/5 章
- 后处理状态展示
- 后处理失败重试

项目详情页：
- 新增章节摘要 Tab
- 新增故事事件 Tab
- 新增人物状态 Tab
- 新增伏笔管理 Tab
```

## 任务 8：Mock 与测试

```text
补充 Mock stage：
- continuation_chapter
- chapter_summary
- story_event
- character_state
- foreshadowing

补充测试：
- 连续生成下一章
- 接受章节后处理
- 批量生成 3 章
- 非法状态
- ContextBuilder 1.5
```

## 最终验收

```text
完成后请自检：
1. V1.0 首章流程是否仍可用？
2. 第一章接受后是否能生成第二章？
3. 第二章是否使用第二章大纲？
4. 第二章是否自动自检和润色？
5. 接受第二章后是否生成摘要、事件、人物状态、伏笔？
6. 项目详情页是否能查看这些状态？
7. 批量生成 3 章是否可用？
8. Mock 模式测试是否通过？
```
