# Novel Agent V2 — V1.5 到 V2.0 完整实施方案


---

# README.md

# Novel Agent V2 — V1.5 到 V2.0 文档包

本目录用于指导 Novel Agent V2 从 **V1.5 连续章节生成版** 升级到 **V2.0 长篇状态与记忆版**。

## V2.0 核心目标

V1.5 已经实现：

- 连续生成下一章
- 批量生成 1 / 3 / 5 章
- 章节摘要 ChapterSummary
- 故事事件 StoryEvent
- 人物状态 CharacterState
- 伏笔记录 ForeshadowingItem
- ContextBuilder 1.5
- 项目详情故事状态查看
- Mock 模式和测试

V2.0 的重点不是继续堆生成能力，而是建立真正支撑长篇创作的 **Temporal State 时间态系统**。

V2.0 要解决的问题：

1. 长篇章节越多，前文摘要越来越散。
2. 人物状态虽然有记录，但缺少统一当前态。
3. 故事事件虽然有记录，但缺少因果链和重要性管理。
4. 伏笔虽然有记录，但缺少活跃伏笔池和快照能力。
5. 后续章节上下文选择还不够智能。
6. 当前没有版本恢复能力。
7. 当前没有状态快照，难以支持回溯、重写和后续分支。
8. ContextBuilder 需要从“拼装上下文”升级为“时间态检索 + 状态融合”。

## 文档清单

| 文件 | 内容 |
|---|---|
| 01-V2.0版本目标与范围.md | V2.0 的目标、边界、验收标准 |
| 02-V2.0时间态数据模型设计.md | TemporalState、EventLog、StateSnapshot、ChapterVersion、LiveStateCache |
| 03-V2.0后端服务与API设计.md | TemporalStateService、MemoryPipelineService、SnapshotService、VersionService、ContextBuilder 2.0 |
| 04-V2.0前端交互设计.md | 时间态面板、事件时间线、人物当前态、伏笔池、快照与版本页面 |
| 05-V2.0上下文与Prompt设计.md | ContextBuilder 2.0、长期摘要、时间切片检索、Prompt 规范 |
| 06-V2.0迁移计划与测试验收.md | 从 V1.5 平滑迁移、测试用例、验收标准 |
| 07-Codex开发提示词.md | 可直接交给 Codex 的开发提示词 |
| Novel-Agent-V2-V1.5到V2.0完整实施方案.md | 合并版完整文档 |

## 推荐开发顺序

1. 数据库扩展：TemporalState、EventLog、StateSnapshot、ChapterVersion、LiveStateCache。
2. 后处理升级：在章节接受后，更新 TemporalState、生成 EventLog、按规则生成 Snapshot。
3. ContextBuilder 2.0：基于当前章节检索相关事件、角色状态、伏笔、快照。
4. 后端 API：时间态查询、事件查询、快照查询、版本查询、版本恢复。
5. 前端页面：项目详情增加时间态、事件时间线、人物当前态、伏笔池、快照、版本 Tab。
6. 测试：连续生成 30 章模拟、状态一致性、快照、版本恢复、上下文检索。


---

# 01-V2.0版本目标与范围.md

# V2.0 版本目标与范围

## 1. 版本定位

V1.5 已经把系统从“首章闭环”升级为“连续章节生成”。V2.0 的目标是把系统从“连续生成工具”升级为“长篇状态与记忆引擎”。

V2.0 不是为了增加更多炫酷功能，而是为后续 V2.5 知识经验系统、V3.0 场景级反应式生成、V3.5 Patch / Branch / Version 架构打基础。

一句话定位：

```text
V2.0 = 长篇小说创作的时间态、状态快照、事件日志和版本管理基础层。
```

---

## 2. V1.5 已完成基础

V1.5 已经完成的能力包括：

```text
继续生成下一章
批量生成 1 / 3 / 5 章
每章接受后生成章节摘要
每章接受后提取故事事件
每章接受后更新人物状态
每章接受后记录伏笔
ContextBuilder 1.5
项目详情故事状态查看
章节导航
Mock 模式支持连续生成
```

这些能力解决了“能连续写”的问题，但还没有解决“长期稳定写”的问题。

---

## 3. V2.0 核心问题

### 3.1 长篇状态分散

V1.5 中，章节摘要、故事事件、人物状态、伏笔记录是分散存储的。

问题：

```text
生成第 20 章时，不知道当前故事总体状态是什么
生成第 30 章时，不知道哪些冲突是活跃的
用户想查“当前主角状态”时，需要从多个表拼装
```

V2.0 要增加 `TemporalState`，把项目当前状态聚合起来。

---

### 3.2 事件缺少长期因果链

V1.5 的 StoryEvent 能记录事件，但缺少：

```text
事件重要性
事件因果关系
事件影响范围
事件是否已经产生后果
事件是否改变人物关系
事件是否改变世界状态
```

V2.0 要升级为正式 `EventLog`。

---

### 3.3 缺少状态快照

长篇创作需要快照：

```text
第 5 章状态快照
第 10 章状态快照
第一卷结束状态快照
重要剧情节点快照
```

没有快照，就无法稳定支持：

```text
状态回溯
章节重写
版本恢复
分支世界线
Patch 影响分析
```

V2.0 要增加 `StateSnapshot`。

---

### 3.4 缺少章节版本

V1.5 可以接受优化版，但历史版本能力弱。

V2.0 要增加 `ChapterVersion`：

```text
原始版
自检优化版
人工修改版
重新生成版
恢复版
```

---

### 3.5 ContextBuilder 需要升级

V1.5 的 ContextBuilder 主要基于：

```text
最近章节摘要
人物状态
故事事件
伏笔
当前大纲
```

V2.0 要升级为：

```text
时间切片检索
相关人物检索
相关事件检索
相关伏笔检索
快照回溯
当前 TemporalState 注入
上下文预算控制
```

---

## 4. V2.0 核心目标

V2.0 必须实现：

```text
1. TemporalState 当前时间态
2. EventLog 正式事件日志
3. StateSnapshot 状态快照
4. ChapterVersion 章节版本
5. LiveStateCache 即时状态缓存
6. ContextBuilder 2.0
7. 章节接受后的状态更新流水线
8. 项目详情中的长篇状态查看
9. 版本查看与恢复
10. 状态快照查看
```

---

## 5. V2.0 不做内容

V2.0 不做以下内容：

```text
RAG 知识库
写作模板库
经验系统
张力曲线建模
场景级生成循环
Writer Agent / Validator Agent / Repair Engine
Patch Agent
Branch 分支世界线
多人协作
开放 API 平台
复杂图谱可视化
```

这些放到后续版本：

```text
V2.5：知识库、经验系统、张力曲线雏形
V3.0：场景级反应式生成
V3.5：Patch、Branch、Version 完整版、协作
```

---

## 6. V2.0 完成后的系统能力

V2.0 完成后，系统应具备以下能力：

```text
可以连续生成 30 章以上
可以查看当前故事总体状态
可以查看当前活跃冲突
可以查看当前活跃伏笔
可以查看主要人物当前状态
可以查看事件时间线
可以按章节生成状态快照
可以查看章节历史版本
可以恢复章节版本
ContextBuilder 可以按当前章节选择相关上下文
后续章节不再简单依赖最近几章摘要
```

---

## 7. V2.0 验收标准

### 7.1 功能验收

```text
1. 接受章节后自动更新 TemporalState
2. 接受章节后自动写入 EventLog
3. 每隔固定章节自动生成 StateSnapshot
4. 每次章节正文变更自动生成 ChapterVersion
5. 章节生成前使用 ContextBuilder 2.0
6. 项目详情页可以查看当前时间态
7. 项目详情页可以查看事件时间线
8. 项目详情页可以查看状态快照
9. 章节页可以查看历史版本
10. 用户可以恢复某个章节版本
```

### 7.2 连续性验收

```text
1. 连续生成 30 章后，人物状态基本一致
2. 重要伏笔没有丢失
3. 已发生事件不会重复发生
4. 活跃冲突能被延续或解决
5. ContextBuilder 能引用早期重要事件
```

### 7.3 工程验收

```text
1. 不破坏 V1.5 现有流程
2. Mock 模式支持 V2.0 全流程
3. 旧项目可以通过迁移脚本补齐 TemporalState
4. 核心 API 有测试
5. README 更新
```


---

# 02-V2.0时间态数据模型设计.md

# V2.0 时间态数据模型设计

## 1. 设计原则

V2.0 的数据模型不替代 V1.5 的表，而是在 V1.5 基础上增加一层“长篇状态管理”。

V1.5 表负责记录生成产物：

```text
NovelProject
NovelChapter
ChapterSummary
StoryEvent
CharacterState
ForeshadowingItem
NovelOutline
```

V2.0 新增表负责管理长篇当前态、历史态、版本态：

```text
TemporalState
EventLog
StateSnapshot
ChapterVersion
LiveStateCache
```

---

## 2. TemporalState 当前时间态

### 2.1 作用

`TemporalState` 是项目当前故事状态的聚合视图。

它不是单章摘要，也不是事件列表，而是回答：

```text
这本小说现在发展到哪里？
当前主线是什么？
当前卷在讲什么？
活跃冲突有哪些？
活跃伏笔有哪些？
主要人物当前处于什么状态？
当前世界状态发生了哪些变化？
```

### 2.2 建议 Prisma 模型

```prisma
model TemporalState {
  id                    String   @id @default(cuid())
  projectId             String   @unique

  currentChapterNo      Int      @default(0)
  currentVolumeNo       Int?     @default(1)

  globalStorySummary    String   @db.Text
  currentVolumeSummary  String?  @db.Text
  currentArcSummary     String?  @db.Text

  activeConflicts       Json?
  activeForeshadowing   Json?
  activeCharacters      Json?
  currentLocations      Json?
  worldState            Json?
  powerSystemState      Json?
  relationshipState     Json?

  lastEventId           String?
  lastSnapshotId        String?

  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  project               NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([currentChapterNo])
}
```

### 2.3 字段说明

| 字段 | 说明 |
|---|---|
| currentChapterNo | 当前已确认到第几章 |
| globalStorySummary | 全书到当前的总体摘要 |
| currentVolumeSummary | 当前分卷摘要 |
| currentArcSummary | 当前剧情阶段摘要 |
| activeConflicts | 当前未解决冲突 |
| activeForeshadowing | 当前未回收伏笔 |
| activeCharacters | 当前活跃人物 |
| currentLocations | 当前活跃地点 |
| worldState | 世界状态变化 |
| powerSystemState | 修炼体系、能力体系状态 |
| relationshipState | 人物关系状态 |
| lastEventId | 最近事件 |
| lastSnapshotId | 最近快照 |

---

## 3. EventLog 正式事件日志

### 3.1 作用

V1.5 的 `StoryEvent` 偏“章节后处理结果”，V2.0 的 `EventLog` 是正式长篇记忆基础。

`EventLog` 要支持：

```text
事件时间线
事件因果关系
事件重要性排序
上下文检索
状态回放
快照生成
后续 Patch 影响分析
```

### 3.2 建议 Prisma 模型

```prisma
model EventLog {
  id                  String   @id @default(cuid())
  projectId           String
  chapterNo           Int
  sceneNo             Int?

  eventType           String
  title               String
  detail              String   @db.Text

  participants        Json?
  relatedCharacters   Json?
  relatedLocations    Json?
  relatedFactions     Json?
  relatedForeshadowing Json?

  cause               String?  @db.Text
  consequence         String?  @db.Text
  impactScope         String?
  importance          Int      @default(3)

  source              String   @default("chapter_accept")
  sourceId            String?

  createdAt           DateTime @default(now())

  project             NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId, chapterNo])
  @@index([projectId, eventType])
  @@index([projectId, importance])
}
```

### 3.3 eventType 建议枚举

```text
PLOT_ADVANCE        剧情推进
CONFLICT_START      冲突开启
CONFLICT_ESCALATE   冲突升级
CONFLICT_RESOLVE    冲突解决
CHARACTER_CHANGE    人物变化
RELATION_CHANGE     关系变化
POWER_UPGRADE       能力提升
ITEM_GAIN           获得物品
LOCATION_CHANGE     地点切换
FACTION_CHANGE      势力变化
FORESHADOWING_ADD   伏笔埋设
FORESHADOWING_RESOLVE 伏笔回收
WORLD_RULE_REVEAL   世界规则揭示
SECRET_REVEAL       秘密揭露
```

### 3.4 importance 规则

```text
1：普通事件，仅供本章记录
2：短期相关，后续 1-3 章可能使用
3：中期重要，后续 5-10 章可能使用
4：主线重要，整个分卷相关
5：核心事件，全书长期相关
```

---

## 4. StateSnapshot 状态快照

### 4.1 作用

`StateSnapshot` 用于保存某个时间点的完整故事状态。

用途：

```text
状态回溯
长篇压缩
版本恢复
后续分支基础
Patch 影响分析
ContextBuilder 快速读取
```

### 4.2 快照生成时机

V2.0 建议：

```text
每 5 章自动生成一次章节快照
每一卷结束生成分卷快照
用户手动保存重要节点快照
发生重大事件时可生成里程碑快照
```

### 4.3 建议 Prisma 模型

```prisma
model StateSnapshot {
  id              String   @id @default(cuid())
  projectId       String

  snapshotType    String
  chapterNo       Int
  volumeNo        Int?

  title           String
  summary         String   @db.Text
  stateData       Json

  includedEvents  Json?
  includedChapters Json?

  createdBy       String   @default("system")
  createdAt       DateTime @default(now())

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId, chapterNo])
  @@index([projectId, snapshotType])
}
```

### 4.4 snapshotType 建议

```text
AUTO_CHAPTER_INTERVAL  每 5 章自动快照
VOLUME_END             分卷结束快照
MILESTONE              里程碑快照
MANUAL                 用户手动快照
BEFORE_REWRITE         重写前快照
```

---

## 5. ChapterVersion 章节版本

### 5.1 作用

每次章节内容变更都保存版本，支持历史查看和恢复。

### 5.2 版本类型

```text
RAW_GENERATED      原始生成版
POLISHED           AI 润色版
ACCEPTED           用户接受版
MANUAL_EDIT        人工编辑版
REGENERATED        重新生成版
RESTORED           恢复版
```

### 5.3 建议 Prisma 模型

```prisma
model ChapterVersion {
  id              String   @id @default(cuid())
  projectId       String
  chapterId       String
  chapterNo       Int

  versionNo       Int
  versionType     String
  title           String?
  content         String   @db.Text

  changeReason    String?
  source          String   @default("system")

  createdAt       DateTime @default(now())

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  chapter         NovelChapter @relation(fields: [chapterId], references: [id], onDelete: Cascade)

  @@unique([chapterId, versionNo])
  @@index([projectId, chapterNo])
}
```

---

## 6. LiveStateCache 即时状态缓存

### 6.1 作用

`LiveStateCache` 保存当前生成时需要快速读取的即时状态。

V2.0 中它主要服务 ContextBuilder 2.0，V3.0 场景级生成会继续使用。

### 6.2 缓存内容

```text
当前活跃人物
当前活跃地点
当前冲突
当前伏笔
最近事件
最近章节摘要
上下文选择结果
```

### 6.3 建议 Prisma 模型

```prisma
model LiveStateCache {
  id          String   @id @default(cuid())
  projectId   String   @unique

  cacheData   Json
  expiresAt   DateTime?
  version     Int      @default(1)

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project     NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}
```

---

## 7. 与 V1.5 表的关系

### 7.1 保留 V1.5 表

V2.0 不删除：

```text
ChapterSummary
StoryEvent
CharacterState
ForeshadowingItem
```

它们仍然作为基础事实表。

### 7.2 V2.0 新表如何使用 V1.5 数据

```text
TemporalState 从 ChapterSummary、CharacterState、ForeshadowingItem、EventLog 聚合
EventLog 可由 StoryEvent 升级/同步生成
StateSnapshot 从 TemporalState + EventLog + CharacterState 聚合
ChapterVersion 从 NovelChapter 的 content / polished_content / final_content 生成
LiveStateCache 从 TemporalState 和最近上下文派生
```

---

## 8. 迁移策略

### 8.1 新项目

新项目在创建时同时初始化：

```text
TemporalState
LiveStateCache
```

初始值：

```json
{
  "currentChapterNo": 0,
  "globalStorySummary": "项目刚创建，尚未生成正式章节。",
  "activeConflicts": [],
  "activeForeshadowing": [],
  "activeCharacters": [],
  "currentLocations": [],
  "worldState": {},
  "relationshipState": {}
}
```

### 8.2 旧项目

对 V1.5 已存在项目执行迁移脚本：

```text
1. 读取 NovelProject
2. 读取已接受章节
3. 读取 ChapterSummary
4. 读取 CharacterState
5. 读取 ForeshadowingItem
6. 生成 TemporalState
7. 将 StoryEvent 同步为 EventLog
8. 为已有章节生成 ChapterVersion
9. 每 5 章生成一个 StateSnapshot
10. 初始化 LiveStateCache
```

---

## 9. 注意事项

### 9.1 不要把 TemporalState 做成巨型不可维护 JSON

虽然部分字段用 Json，但要保持字段边界清晰：

```text
activeConflicts
activeForeshadowing
activeCharacters
currentLocations
worldState
relationshipState
```

不要全部塞进一个 `stateData`。

### 9.2 EventLog 要可检索

`EventLog` 必须有：

```text
projectId
chapterNo
eventType
importance
```

否则后续 ContextBuilder 无法高效检索。

### 9.3 ChapterVersion 不等于 Branch

V2.0 只做单线版本恢复，不做分支世界线。

分支放到 V3.5。


---

# 03-V2.0后端服务与API设计.md

# V2.0 后端服务与 API 设计

## 1. 后端升级目标

V2.0 后端的核心目标是建立长篇状态服务层。

新增服务：

```text
TemporalStateService
EventLogService
SnapshotService
ChapterVersionService
LiveStateCacheService
MemoryPipelineService
ContextBuilder 2.0
MigrationService
```

其中最核心的是：

```text
MemoryPipelineService：章节接受后的状态更新流水线
ContextBuilder 2.0：生成章节前的长篇上下文构建器
```

---

## 2. 后端服务设计

## 2.1 TemporalStateService

### 2.1.1 职责

```text
初始化项目时间态
读取当前时间态
根据章节后处理结果更新时间态
重建时间态
返回项目当前状态摘要
```

### 2.1.2 文件位置

```text
apps/api/src/services/TemporalStateService.ts
```

### 2.1.3 方法设计

```ts
export class TemporalStateService {
  async initProjectState(projectId: string): Promise<TemporalState>

  async getByProjectId(projectId: string): Promise<TemporalState | null>

  async updateAfterChapterAccepted(input: {
    projectId: string
    chapterNo: number
    chapterSummary: ChapterSummary
    eventLogs: EventLog[]
    characterStates: CharacterState[]
    foreshadowingItems: ForeshadowingItem[]
  }): Promise<TemporalState>

  async rebuildFromHistory(projectId: string): Promise<TemporalState>

  async getStateForContext(projectId: string): Promise<TemporalStateContext>
}
```

### 2.1.4 updateAfterChapterAccepted 逻辑

```text
1. 读取旧 TemporalState
2. 读取本章摘要
3. 合并 globalStorySummary
4. 更新 currentChapterNo
5. 更新 activeConflicts
6. 更新 activeForeshadowing
7. 更新 activeCharacters
8. 更新 relationshipState
9. 更新 worldState
10. 写入 TemporalState
11. 更新 LiveStateCache
```

---

## 2.2 EventLogService

### 2.2.1 职责

```text
将 V1.5 StoryEvent 升级为正式 EventLog
支持按章节、人物、事件类型、重要性查询
支持 ContextBuilder 事件检索
```

### 2.2.2 文件位置

```text
apps/api/src/services/EventLogService.ts
```

### 2.2.3 方法设计

```ts
export class EventLogService {
  async createFromStoryEvents(input: {
    projectId: string
    chapterNo: number
    storyEvents: StoryEvent[]
  }): Promise<EventLog[]>

  async createMany(events: CreateEventLogInput[]): Promise<EventLog[]>

  async listByProject(projectId: string, query?: {
    chapterNo?: number
    eventType?: string
    minImportance?: number
    characterName?: string
    limit?: number
  }): Promise<EventLog[]>

  async getImportantEventsForContext(input: {
    projectId: string
    currentChapterNo: number
    limit?: number
  }): Promise<EventLog[]>

  async getRelatedEvents(input: {
    projectId: string
    characterNames?: string[]
    foreshadowingIds?: string[]
    locationNames?: string[]
    minImportance?: number
    limit?: number
  }): Promise<EventLog[]>
}
```

### 2.2.4 重要事件检索规则

优先级：

```text
1. importance >= 4 的全书/分卷关键事件
2. 最近 3 章的重要事件
3. 与当前章节大纲相关人物有关的事件
4. 与当前活跃伏笔有关的事件
5. 与当前地点或势力有关的事件
```

---

## 2.3 SnapshotService

### 2.3.1 职责

```text
自动生成状态快照
手动生成状态快照
查询快照
读取某个快照
基于快照重建上下文
```

### 2.3.2 文件位置

```text
apps/api/src/services/SnapshotService.ts
```

### 2.3.3 方法设计

```ts
export class SnapshotService {
  async maybeCreateAutoSnapshot(input: {
    projectId: string
    chapterNo: number
  }): Promise<StateSnapshot | null>

  async createSnapshot(input: {
    projectId: string
    chapterNo: number
    snapshotType: string
    title?: string
    createdBy?: string
  }): Promise<StateSnapshot>

  async listByProject(projectId: string): Promise<StateSnapshot[]>

  async getById(snapshotId: string): Promise<StateSnapshot>

  async getLatestBeforeChapter(input: {
    projectId: string
    chapterNo: number
  }): Promise<StateSnapshot | null>
}
```

### 2.3.4 自动快照规则

V2.0 默认：

```ts
const SNAPSHOT_INTERVAL = 5
```

逻辑：

```text
如果 chapterNo % 5 === 0，则创建 AUTO_CHAPTER_INTERVAL 快照。
```

---

## 2.4 ChapterVersionService

### 2.4.1 职责

```text
创建章节版本
查询章节版本
恢复章节版本
在章节生成、润色、接受、人工编辑时自动保存版本
```

### 2.4.2 文件位置

```text
apps/api/src/services/ChapterVersionService.ts
```

### 2.4.3 方法设计

```ts
export class ChapterVersionService {
  async createVersion(input: {
    projectId: string
    chapterId: string
    chapterNo: number
    versionType: string
    title?: string
    content: string
    changeReason?: string
    source?: string
  }): Promise<ChapterVersion>

  async listVersions(input: {
    projectId: string
    chapterNo: number
  }): Promise<ChapterVersion[]>

  async restoreVersion(input: {
    projectId: string
    chapterNo: number
    versionId: string
  }): Promise<NovelChapter>
}
```

### 2.4.4 版本创建时机

```text
ChapterGenerator 生成正文后：RAW_GENERATED
PolishGenerator 生成优化版后：POLISHED
acceptChapter 后：ACCEPTED
用户手动编辑章节后：MANUAL_EDIT
恢复历史版本后：RESTORED
```

---

## 2.5 LiveStateCacheService

### 2.5.1 职责

```text
维护项目即时状态缓存
给 ContextBuilder 快速读取
在 TemporalState 更新后刷新缓存
```

### 2.5.2 文件位置

```text
apps/api/src/services/LiveStateCacheService.ts
```

### 2.5.3 方法设计

```ts
export class LiveStateCacheService {
  async init(projectId: string): Promise<LiveStateCache>

  async get(projectId: string): Promise<LiveStateCache | null>

  async refresh(projectId: string): Promise<LiveStateCache>

  async updateCacheData(projectId: string, data: Record<string, any>): Promise<LiveStateCache>
}
```

---

## 2.6 MemoryPipelineService

### 2.6.1 职责

V1.5 中章节接受后已经会生成摘要、事件、人物状态、伏笔。

V2.0 要把这些后处理串成正式流水线：

```text
acceptChapter
  ↓
保存 ChapterVersion
  ↓
生成 / 确认 ChapterSummary
  ↓
生成 StoryEvent
  ↓
同步为 EventLog
  ↓
更新 CharacterState
  ↓
更新 ForeshadowingItem
  ↓
更新 TemporalState
  ↓
刷新 LiveStateCache
  ↓
按规则生成 StateSnapshot
```

### 2.6.2 文件位置

```text
apps/api/src/services/MemoryPipelineService.ts
```

### 2.6.3 方法设计

```ts
export class MemoryPipelineService {
  async runAfterChapterAccepted(input: {
    projectId: string
    chapterNo: number
  }): Promise<MemoryPipelineResult>
}
```

### 2.6.4 返回值

```ts
export interface MemoryPipelineResult {
  chapterSummaryId?: string
  eventLogCount: number
  characterStateCount: number
  foreshadowingCount: number
  temporalStateUpdated: boolean
  snapshotCreated: boolean
  snapshotId?: string
  liveStateCacheUpdated: boolean
}
```

---

## 3. ContextBuilder 2.0

### 3.1 目标

V1.5 的 ContextBuilder 是轻量上下文拼装。

V2.0 要升级为：

```text
当前时间态 + 最近章节 + 重要历史事件 + 相关人物 + 活跃伏笔 + 快照摘要 + 当前章节大纲
```

### 3.2 文件位置

继续使用原文件，升级方法：

```text
apps/api/src/services/ContextBuilder.ts
```

### 3.3 新增方法

```ts
async buildChapterContextV2(input: {
  projectId: string
  chapterNo: number
  maxTokens?: number
}): Promise<ChapterContextV2>
```

### 3.4 上下文组成

```text
1. projectInfo：项目基础信息
2. selectedConcept：选中创意
3. temporalState：当前时间态
4. latestSnapshot：当前章节前最近快照
5. recentChapterSummaries：最近 3-5 章摘要
6. importantEvents：重要事件
7. relatedEvents：与当前大纲相关事件
8. characterStates：当前主要人物状态
9. activeForeshadowing：活跃伏笔
10. currentOutline：当前章节大纲
11. constraints：项目约束
```

### 3.5 Token 预算策略

V2.0 建议引入简单上下文预算：

```text
项目和创意：10%
TemporalState：20%
最近章节摘要：20%
重要事件：15%
人物状态：15%
伏笔：10%
当前大纲和约束：10%
```

先不需要精确 token 计算，可以使用字符长度近似控制。

---

## 4. API 设计

## 4.1 Temporal State API

```http
GET /api/projects/:id/temporal-state
POST /api/projects/:id/temporal-state/rebuild
```

说明：

- GET：查看当前项目时间态
- rebuild：从历史章节、摘要、事件、人物状态重建时间态

---

## 4.2 EventLog API

```http
GET /api/projects/:id/event-logs
GET /api/projects/:id/event-logs/:eventId
```

支持 query：

```text
chapterNo
eventType
minImportance
characterName
limit
```

---

## 4.3 Snapshot API

```http
GET /api/projects/:id/snapshots
POST /api/projects/:id/snapshots
GET /api/projects/:id/snapshots/:snapshotId
```

POST 用于手动创建快照。

---

## 4.4 ChapterVersion API

```http
GET /api/projects/:id/chapters/:chapterNo/versions
POST /api/projects/:id/chapters/:chapterNo/versions/:versionId/restore
```

---

## 4.5 LiveStateCache API

```http
GET /api/projects/:id/live-state-cache
POST /api/projects/:id/live-state-cache/refresh
```

---

## 5. 现有 API 改造点

### 5.1 acceptChapter 改造

当前：

```text
接受优化版 → 更新章节 final_content → 状态 READY_FOR_NEXT_CHAPTER
```

V2.0 改为：

```text
接受优化版
  ↓
创建 ChapterVersion(ACCEPTED)
  ↓
执行 MemoryPipelineService.runAfterChapterAccepted
  ↓
更新项目状态 READY_FOR_NEXT_CHAPTER
```

### 5.2 generateChapter 改造

当前使用 ContextBuilder 1.5。

V2.0 改为：

```text
生成章节前调用 buildChapterContextV2
```

但为了兼容，可以保留 fallback：

```text
如果 V2 上下文构建失败，则回退到 V1.5 上下文。
```

---

## 6. 错误处理

新增错误码建议：

```text
TEMPORAL_STATE_NOT_FOUND
SNAPSHOT_NOT_FOUND
CHAPTER_VERSION_NOT_FOUND
VERSION_RESTORE_FAILED
MEMORY_PIPELINE_FAILED
```

如果不想新增太多，可以统一用：

```text
INTERNAL_ERROR
NOT_FOUND
INVALID_OPERATION
```

但建议至少为版本恢复和时间态缺失提供明确错误。

---

## 7. 日志

所有 V2.0 新流程写入 `AiGenerationLog` 或系统日志：

```text
TEMPORAL_STATE_UPDATE
EVENT_LOG_CREATE
SNAPSHOT_CREATE
CHAPTER_VERSION_CREATE
CHAPTER_VERSION_RESTORE
LIVE_STATE_CACHE_REFRESH
CONTEXT_BUILDER_V2
MEMORY_PIPELINE
```


---

# 04-V2.0前端交互设计.md

# V2.0 前端交互设计

## 1. 前端升级目标

V1.5 前端已经支持连续章节生成和基础故事状态查看。

V2.0 前端要新增“长篇状态管理视图”，让用户可以看到：

```text
当前故事状态
事件时间线
人物当前态
活跃伏笔池
状态快照
章节版本
上下文来源
```

核心目标不是增加复杂操作，而是提高长篇创作的可控性。

---

## 2. 项目详情页升级

### 2.1 路由

```text
apps/web/app/projects/[id]/page.tsx
```

### 2.2 新增 Tab

在项目详情页新增：

```text
时间态总览
事件时间线
人物当前态
伏笔池
状态快照
章节版本
AI 日志
```

如果已有 Tab，则整合为：

```text
基础信息
设定与人物
章节大纲
已生成章节
长篇状态
事件时间线
伏笔池
快照
AI 日志
```

---

## 3. 长篇状态 Tab

### 3.1 展示内容

调用：

```http
GET /api/projects/:id/temporal-state
```

展示：

```text
当前章节
当前卷
全书摘要
当前卷摘要
当前剧情阶段摘要
活跃冲突
活跃人物
当前地点
世界状态变化
人物关系状态
最近快照
```

### 3.2 UI 建议

使用卡片分区：

```text
卡片 1：当前进度
卡片 2：全书摘要
卡片 3：当前阶段
卡片 4：活跃冲突
卡片 5：活跃伏笔
卡片 6：主要人物状态
卡片 7：世界状态
```

### 3.3 操作按钮

```text
刷新时间态
从历史重建时间态
查看最近快照
```

“从历史重建时间态”调用：

```http
POST /api/projects/:id/temporal-state/rebuild
```

---

## 4. 事件时间线 Tab

### 4.1 API

```http
GET /api/projects/:id/event-logs
```

### 4.2 筛选条件

```text
章节号
事件类型
重要性
人物名称
```

### 4.3 展示字段

```text
章节号
事件类型
标题
详情
参与人物
原因
结果
重要性
创建时间
```

### 4.4 UI 建议

使用时间线形式：

```text
第 1 章
  - 主角被逐出家族
  - 觉醒远古龙魂

第 2 章
  - 主角第一次炼丹
  - 与反派冲突升级
```

重要性用星级或标签展示。

---

## 5. 人物当前态 Tab

V1.5 可能已经有 CharacterState 展示，V2.0 要增强为“当前态视图”。

### 5.1 展示内容

```text
角色名
当前地点
当前状态
当前目标
能力等级
情绪状态
已知秘密
关系状态
最近出场章节
```

### 5.2 数据来源

优先：

```text
TemporalState.activeCharacters
```

补充：

```text
CharacterState 最新记录
```

---

## 6. 伏笔池 Tab

### 6.1 展示内容

```text
伏笔内容
创建章节
预计回收章节
当前状态
重要性
关联人物
关联事件
```

### 6.2 状态

```text
OPEN
RESOLVED
ABANDONED
```

### 6.3 UI 建议

按状态分组：

```text
未回收伏笔
已回收伏笔
废弃伏笔
```

---

## 7. 状态快照页面

### 7.1 API

```http
GET /api/projects/:id/snapshots
POST /api/projects/:id/snapshots
GET /api/projects/:id/snapshots/:snapshotId
```

### 7.2 列表展示

```text
快照标题
快照类型
章节号
摘要
创建方式
创建时间
查看详情
```

### 7.3 快照详情

展示：

```text
快照摘要
完整 stateData
包含事件
包含章节
```

### 7.4 操作

```text
手动创建快照
查看快照详情
复制快照摘要
```

V2.0 不做“恢复整个项目到快照”，只做查看。

---

## 8. 章节版本页面

### 8.1 入口

章节页增加按钮：

```text
查看历史版本
```

### 8.2 API

```http
GET /api/projects/:id/chapters/:chapterNo/versions
POST /api/projects/:id/chapters/:chapterNo/versions/:versionId/restore
```

### 8.3 展示内容

```text
版本号
版本类型
标题
变更原因
创建时间
内容预览
查看完整内容
恢复此版本
```

### 8.4 恢复交互

点击“恢复此版本”时二次确认：

```text
确定要将当前章节恢复到该版本吗？
系统会自动保存当前内容为一个新版本，方便回退。
```

恢复后：

```text
刷新章节正文
新增 RESTORED 类型版本
提示恢复成功
```

---

## 9. 章节页升级

### 9.1 新增内容

章节页新增：

```text
版本历史入口
当前章节状态摘要
本章事件日志入口
本章是否已纳入时间态
本章是否已生成快照
```

### 9.2 接受优化版后的反馈

接受优化版后展示：

```text
章节已接受
章节摘要已生成
事件日志已写入
人物状态已更新
伏笔状态已更新
时间态已更新
快照：已生成 / 未达到快照间隔
```

这对应后端 `MemoryPipelineResult`。

---

## 10. 项目列表页升级

项目列表显示：

```text
当前章节数
当前时间态章节
最近快照章节
活跃伏笔数量
活跃冲突数量
```

如果接口暂时不方便，可以只显示：

```text
当前章节数
最近更新时间
状态
```

V2.0 优先保证项目详情页完整。

---

## 11. 空状态和错误状态

### 11.1 时间态为空

显示：

```text
暂无时间态数据。可能是旧项目或尚未接受章节。
可以点击“从历史重建时间态”。
```

### 11.2 快照为空

显示：

```text
暂无状态快照。系统会每 5 章自动生成，也可以手动创建。
```

### 11.3 版本为空

显示：

```text
暂无章节版本。生成、润色、接受或手动编辑章节后会自动创建版本。
```

---

## 12. V2.0 前端验收

```text
1. 项目详情可以查看 TemporalState
2. 可以查看事件时间线
3. 可以按事件类型和重要性筛选事件
4. 可以查看快照列表和快照详情
5. 可以手动创建快照
6. 章节页可以查看版本历史
7. 可以恢复章节版本
8. 接受章节后能看到记忆流水线执行结果
9. 所有新页面有 loading、error、empty 状态
```


---

# 05-V2.0上下文与Prompt设计.md

# V2.0 上下文构建与 Prompt 设计

## 1. ContextBuilder 2.0 目标

V1.5 的 ContextBuilder 主要解决连续章节生成：

```text
最近章节摘要
故事事件
人物状态
伏笔记录
当前大纲
```

V2.0 的 ContextBuilder 要解决长篇生成：

```text
长篇状态
时间切片
相关事件
重要历史节点
人物当前态
活跃伏笔
状态快照
上下文预算
```

核心目标：

```text
不是把所有前文塞给模型，而是选择最相关、最重要、最当前的上下文。
```

---

## 2. ContextBuilder 2.0 输入输出

### 2.1 输入

```ts
export interface BuildChapterContextV2Input {
  projectId: string
  chapterNo: number
  maxTokens?: number
}
```

### 2.2 输出

```ts
export interface ChapterContextV2 {
  projectInfo: ProjectInfo
  selectedConcept: ConceptInfo

  temporalState: TemporalStateContext
  latestSnapshot?: SnapshotContext

  recentChapterSummaries: ChapterSummaryContext[]
  importantEvents: EventLogContext[]
  relatedEvents: EventLogContext[]

  characterStates: CharacterStateContext[]
  activeForeshadowing: ForeshadowingContext[]

  currentOutline: OutlineContext
  constraints: ProjectConstraintContext[]

  contextMeta: {
    builderVersion: "2.0"
    chapterNo: number
    usedSnapshotId?: string
    eventCount: number
    summaryCount: number
    characterStateCount: number
    foreshadowingCount: number
  }
}
```

---

## 3. 上下文组成

## 3.1 项目基础信息

包括：

```text
题材
风格
篇幅
用户灵感
当前状态
```

用途：

```text
保证生成风格不跑偏
```

---

## 3.2 选中创意

包括：

```text
书名
一句话卖点
主角设定
核心金手指
世界观亮点
主线冲突
爽点节奏
```

用途：

```text
保证长期创作不偏离原始卖点
```

---

## 3.3 TemporalState 当前时间态

包括：

```text
全书摘要
当前卷摘要
当前剧情阶段摘要
活跃冲突
活跃伏笔
活跃人物
当前地点
世界状态
人物关系状态
```

这是 V2.0 的核心。

---

## 3.4 最新快照

检索：

```text
当前章节之前最近的 StateSnapshot
```

用途：

```text
提供较远历史的压缩状态
避免最近摘要覆盖不了长期背景
```

---

## 3.5 最近章节摘要

默认取：

```text
当前章节前 3-5 章摘要
```

规则：

```text
chapterNo <= 10：取前 5 章
chapterNo > 10：取前 3 章 + 最近快照
```

---

## 3.6 重要事件

检索：

```text
importance >= 4 的事件
```

限制：

```text
最多 10 条
优先最近事件
优先当前卷事件
```

---

## 3.7 相关事件

根据当前章节大纲提取关键词：

```text
人物名
地点
势力
伏笔
冲突关键词
```

然后检索 EventLog。

V2.0 不需要复杂向量检索，先做结构化匹配：

```text
relatedCharacters
relatedLocations
relatedFactions
relatedForeshadowing
eventType
```

---

## 3.8 人物当前状态

优先取：

```text
TemporalState.activeCharacters
```

补充取：

```text
CharacterState 最新记录
```

---

## 3.9 活跃伏笔

取：

```text
ForeshadowingItem.status = OPEN
```

排序：

```text
importance DESC
expected_resolve_chapter_no ASC
created_chapter_no ASC
```

---

## 3.10 当前章节大纲

包括：

```text
章节标题
章节目标
主要事件
冲突
人物变化
伏笔
结尾钩子
预期字数
```

---

## 3.11 项目约束

包括用户长期约束：

```text
不要系统流
主角更狠
节奏更快
减少感情线
```

---

## 4. 上下文预算策略

V2.0 先使用字符数近似控制。

建议默认最大上下文字符数：

```text
maxContextChars = 24000
```

分配：

```text
项目和创意：2000
TemporalState：5000
快照：3000
最近章节摘要：4000
重要事件：3000
相关事件：2500
人物状态：2500
活跃伏笔：1500
当前大纲和约束：2500
```

如果超出，按以下优先级裁剪：

```text
1. 低重要性事件
2. 较旧的普通章节摘要
3. 非活跃人物状态
4. 低重要性伏笔
5. 快照详细 stateData
```

不能裁剪：

```text
当前章节大纲
项目约束
TemporalState 的核心摘要
```

---

## 5. Prompt 设计

## 5.1 章节生成 Prompt V2

```text
你是长篇网文小说主创 Agent，正在基于项目长期状态生成当前章节。

你必须遵守以下原则：
1. 严格遵守当前章节大纲。
2. 严格遵守世界观、力量体系、人物状态和项目约束。
3. 不得重复已经发生过的关键事件。
4. 不得让人物状态、地点、关系与当前时间态冲突。
5. 必须延续当前活跃冲突。
6. 如涉及活跃伏笔，只能合理推进，不能随意回收。
7. 章节结尾必须有钩子。
8. 保持既定题材和风格。
9. 输出正文，不要输出分析过程。

【项目基础信息】
{{projectInfo}}

【选中创意】
{{selectedConcept}}

【当前时间态 TemporalState】
{{temporalState}}

【最近状态快照】
{{latestSnapshot}}

【最近章节摘要】
{{recentChapterSummaries}}

【重要历史事件】
{{importantEvents}}

【与本章相关事件】
{{relatedEvents}}

【人物当前状态】
{{characterStates}}

【活跃伏笔】
{{activeForeshadowing}}

【当前章节大纲】
{{currentOutline}}

【用户约束】
{{constraints}}

请生成第 {{chapterNo}} 章正文。
```

---

## 5.2 TemporalState 更新 Prompt

章节接受后，用于更新时间态。

```text
你是长篇小说状态管理员。请基于当前章节内容、章节摘要、事件日志、人物状态和伏笔变化，更新项目当前时间态。

要求：
1. 保留长期重要信息。
2. 合并已经解决的冲突。
3. 更新仍然活跃的冲突。
4. 更新未回收伏笔。
5. 更新主要人物当前状态。
6. 更新人物关系变化。
7. 更新世界状态变化。
8. 输出 JSON，不要输出多余文本。

【旧 TemporalState】
{{oldTemporalState}}

【本章摘要】
{{chapterSummary}}

【本章事件日志】
{{eventLogs}}

【人物状态变化】
{{characterStates}}

【伏笔变化】
{{foreshadowingItems}}

请输出：
{
  "globalStorySummary": "...",
  "currentVolumeSummary": "...",
  "currentArcSummary": "...",
  "activeConflicts": [],
  "activeForeshadowing": [],
  "activeCharacters": [],
  "currentLocations": [],
  "worldState": {},
  "powerSystemState": {},
  "relationshipState": {}
}
```

---

## 5.3 EventLog 生成 Prompt

如果 V1.5 的 StoryEvent 质量不够，可以用本 Prompt 生成正式 EventLog。

```text
你是长篇小说事件日志整理器。请从章节正文中提取对后续创作有价值的事件。

要求：
1. 只提取对剧情、人物、伏笔、关系、能力、世界状态有影响的事件。
2. 不要提取普通描写。
3. 每个事件需要标注重要性 1-5。
4. 输出 JSON 数组。

事件类型可选：
PLOT_ADVANCE
CONFLICT_START
CONFLICT_ESCALATE
CONFLICT_RESOLVE
CHARACTER_CHANGE
RELATION_CHANGE
POWER_UPGRADE
ITEM_GAIN
LOCATION_CHANGE
FACTION_CHANGE
FORESHADOWING_ADD
FORESHADOWING_RESOLVE
WORLD_RULE_REVEAL
SECRET_REVEAL

【章节正文】
{{chapterContent}}

【章节摘要】
{{chapterSummary}}

请输出：
{
  "events": [
    {
      "eventType": "PLOT_ADVANCE",
      "title": "",
      "detail": "",
      "participants": [],
      "relatedCharacters": [],
      "relatedLocations": [],
      "relatedFactions": [],
      "relatedForeshadowing": [],
      "cause": "",
      "consequence": "",
      "impactScope": "chapter|arc|volume|global",
      "importance": 3
    }
  ]
}
```

---

## 5.4 StateSnapshot 生成 Prompt

```text
你是长篇小说状态快照整理器。请基于当前时间态、事件日志、章节摘要、人物状态、伏笔状态，生成一个状态快照。

要求：
1. 摘要要能帮助后续章节理解当前故事状态。
2. 保留主线、冲突、人物、伏笔、世界状态。
3. 不要过度冗长。
4. 输出 JSON。

【TemporalState】
{{temporalState}}

【最近事件】
{{eventLogs}}

【最近章节摘要】
{{chapterSummaries}}

【人物状态】
{{characterStates}}

【伏笔状态】
{{foreshadowingItems}}

请输出：
{
  "title": "第 X 章状态快照",
  "summary": "",
  "stateData": {
    "story": {},
    "characters": [],
    "conflicts": [],
    "foreshadowing": [],
    "worldState": {},
    "relationshipState": {}
  }
}
```

---

## 6. 生成日志 stage 建议

```text
CONTEXT_BUILDER_V2
TEMPORAL_STATE_UPDATE
EVENT_LOG_GENERATE
SNAPSHOT_GENERATE
CHAPTER_VERSION_CREATE
LIVE_STATE_CACHE_REFRESH
MEMORY_PIPELINE
```

---

## 7. Mock 模式要求

Mock 模式必须支持：

```text
TemporalState 更新结果
EventLog 结果
StateSnapshot 结果
ChapterVersion 创建
LiveStateCache 刷新
ContextBuilder 2.0 输出
```

Mock 数据要保持前后章节递增，不要每次返回同一份状态。


---

# 06-V2.0迁移计划与测试验收.md

# V2.0 迁移计划与测试验收

## 1. 迁移目标

V2.0 要在不破坏 V1.5 的基础上平滑升级。

要求：

```text
旧项目可继续使用
已生成章节不丢失
已存在 ChapterSummary / StoryEvent / CharacterState / ForeshadowingItem 可被利用
新表可通过迁移脚本补齐
V1.5 的连续生成流程仍然可用
```

---

## 2. 数据库迁移步骤

### 2.1 Prisma Schema 增加模型

新增：

```text
TemporalState
EventLog
StateSnapshot
ChapterVersion
LiveStateCache
```

### 2.2 运行迁移

```bash
npx prisma migrate dev --name add_temporal_state_v2
npx prisma generate
```

---

## 3. 旧项目数据补齐脚本

### 3.1 脚本位置

```text
apps/api/scripts/migrate-v15-to-v20.ts
```

### 3.2 迁移逻辑

```text
1. 查询所有 NovelProject
2. 对每个项目检查是否存在 TemporalState
3. 如果不存在，读取已有章节和摘要
4. 读取已有 StoryEvent 并同步成 EventLog
5. 读取已有 CharacterState 和 ForeshadowingItem
6. 生成 TemporalState
7. 为每个已有章节生成 ChapterVersion
8. 每 5 章生成 StateSnapshot
9. 创建 LiveStateCache
```

### 3.3 幂等要求

脚本必须可重复执行。

规则：

```text
如果 TemporalState 已存在，不重复创建
如果 EventLog 已从某个 StoryEvent 同步过，不重复创建
如果 ChapterVersion 已存在，不重复创建
如果 Snapshot 已存在，不重复创建
```

---

## 4. 开发阶段划分

## 4.1 阶段一：数据模型和服务骨架

任务：

```text
1. 修改 Prisma schema
2. 生成迁移
3. 实现 TemporalStateService
4. 实现 EventLogService
5. 实现 SnapshotService
6. 实现 ChapterVersionService
7. 实现 LiveStateCacheService
```

验收：

```text
新表可创建
基础 CRUD 可用
测试通过
```

---

## 4.2 阶段二：MemoryPipeline

任务：

```text
1. 实现 MemoryPipelineService
2. 改造 acceptChapter
3. 接受章节后自动创建 ChapterVersion
4. 自动同步 EventLog
5. 自动更新 TemporalState
6. 自动刷新 LiveStateCache
7. 每 5 章自动生成 Snapshot
```

验收：

```text
接受第 1 章后 TemporalState 更新
接受第 5 章后 Snapshot 自动生成
章节版本自动创建
```

---

## 4.3 阶段三：ContextBuilder 2.0

任务：

```text
1. 新增 buildChapterContextV2
2. 接入 TemporalState
3. 接入 LatestSnapshot
4. 接入 EventLog 检索
5. 接入人物当前态
6. 接入活跃伏笔
7. 接入上下文预算裁剪
8. 改造 ChapterGenerator 使用 V2 上下文
```

验收：

```text
生成第 N 章时上下文包含 TemporalState
上下文包含最近快照
上下文包含重要事件
上下文不会无限膨胀
```

---

## 4.4 阶段四：API 与前端

任务：

```text
1. 新增 TemporalState API
2. 新增 EventLog API
3. 新增 Snapshot API
4. 新增 ChapterVersion API
5. 新增 LiveStateCache API
6. 项目详情页增加长篇状态视图
7. 章节页增加版本历史
8. 支持版本恢复
```

验收：

```text
前端可以查看时间态
前端可以查看事件时间线
前端可以查看快照
前端可以查看和恢复章节版本
```

---

## 4.5 阶段五：迁移、Mock、测试、文档

任务：

```text
1. 实现迁移脚本
2. Mock 模式补齐 V2.0 数据
3. 增加单元测试
4. 增加流程测试
5. 更新 README
```

---

## 5. 测试设计

## 5.1 单元测试

### TemporalStateService

```text
initProjectState 可以初始化状态
updateAfterChapterAccepted 可以更新时间态
rebuildFromHistory 可以从历史重建
```

### EventLogService

```text
createFromStoryEvents 可以同步事件
listByProject 可以按条件查询
getImportantEventsForContext 可以返回重要事件
```

### SnapshotService

```text
maybeCreateAutoSnapshot 在第 5 章创建快照
第 4 章不创建快照
createSnapshot 可手动创建
```

### ChapterVersionService

```text
createVersion 可以创建版本
listVersions 可以列出版本
restoreVersion 可以恢复版本
恢复后创建 RESTORED 版本
```

### ContextBuilder 2.0

```text
buildChapterContextV2 包含 TemporalState
包含 LatestSnapshot
包含 importantEvents
包含 currentOutline
上下文裁剪后不为空
```

---

## 5.2 集成测试

### 正向流程

```text
创建项目
生成创意
选择创意
生成设定
生成人物
生成大纲
生成 1-5 章
接受每章
验证 TemporalState 更新
验证 EventLog 创建
验证 ChapterVersion 创建
验证第 5 章 Snapshot 创建
生成第 6 章时使用 ContextBuilder 2.0
```

### 版本恢复流程

```text
生成章节
润色章节
接受章节
手动修改章节
查看版本列表
恢复旧版本
验证章节 final_content 被更新
验证新增 RESTORED 版本
```

### 迁移流程

```text
构造 V1.5 项目
运行 migrate-v15-to-v20
验证 TemporalState 存在
验证 EventLog 存在
验证 ChapterVersion 存在
验证 Snapshot 存在
再次运行脚本不重复生成
```

---

## 6. 手动验收清单

```text
1. 打开已有 V1.5 项目，运行迁移后可以看到长篇状态
2. 新项目创建后自动初始化 TemporalState
3. 接受第 1 章后，时间态更新为当前第 1 章
4. 接受第 5 章后，自动生成快照
5. 项目详情页可以查看事件时间线
6. 项目详情页可以查看活跃伏笔
7. 章节页可以查看版本历史
8. 章节页可以恢复旧版本
9. 生成后续章节时，日志显示使用 ContextBuilder 2.0
10. Mock 模式可以完整演示 V2.0
```

---

## 7. V2.0 发布标准

```text
1. 不破坏 V1.5 的连续生成
2. TemporalState、EventLog、Snapshot、Version、LiveStateCache 全部可用
3. 接受章节后 MemoryPipeline 自动执行
4. ContextBuilder 2.0 接入章节生成
5. 前端能查看长篇状态、事件、快照、版本
6. 支持版本恢复
7. 迁移脚本可重复执行
8. Mock 模式可演示
9. 核心测试通过
```


---

# 07-Codex开发提示词.md

# Codex 开发提示词：Novel Agent V2 从 V1.5 升级到 V2.0

下面提示词可直接交给 Codex 使用。

---

## 主提示词

```text
当前项目是 Novel Agent V2。V1.5 已经实现完成，现在需要开发 V2.0。

V1.5 已完成：
1. 连续生成下一章
2. 批量生成 1 / 3 / 5 章
3. ChapterSummary 章节摘要
4. StoryEvent 故事事件
5. CharacterState 人物状态
6. ForeshadowingItem 伏笔记录
7. ContextBuilder 1.5
8. 项目详情故事状态查看
9. Mock 模式和测试

现在开发 V2.0：长篇状态与记忆版。

V2.0 核心目标：
把系统从“连续章节生成工具”升级为“长篇状态与记忆引擎”。

请注意：
不要开发 V2.5 的 RAG 知识库、经验系统、张力曲线。
不要开发 V3.0 的场景级生成、Writer Agent、Validator Agent、Repair Engine。
不要开发 V3.5 的 Patch、Branch、多分支世界线、多人协作。
当前只做 V2.0 的 Temporal State、EventLog、Snapshot、Version、LiveStateCache 和 ContextBuilder 2.0。

必须实现以下内容：

一、数据库模型
在 Prisma schema 中新增：
1. TemporalState
2. EventLog
3. StateSnapshot
4. ChapterVersion
5. LiveStateCache

要求：
- 不删除 V1.5 已有表
- 不破坏 ChapterSummary、StoryEvent、CharacterState、ForeshadowingItem
- 新表与 NovelProject 建立 projectId 关联
- ChapterVersion 与 NovelChapter 建立 chapterId 关联
- EventLog 支持 projectId + chapterNo + eventType + importance 查询
- StateSnapshot 支持 projectId + chapterNo 查询

二、后端服务
新增：
1. TemporalStateService
2. EventLogService
3. SnapshotService
4. ChapterVersionService
5. LiveStateCacheService
6. MemoryPipelineService

服务职责：
- TemporalStateService：初始化、查询、更新、重建项目时间态
- EventLogService：从 StoryEvent 生成 EventLog，并支持按章节、人物、类型、重要性查询
- SnapshotService：每 5 章自动创建快照，支持手动创建和查询
- ChapterVersionService：创建章节版本、查询版本、恢复版本
- LiveStateCacheService：初始化、刷新和查询即时状态缓存
- MemoryPipelineService：章节接受后串联所有记忆更新动作

三、改造章节接受流程
改造 acceptChapter：

当前流程：
接受优化版 → 更新章节 final_content → 项目状态 READY_FOR_NEXT_CHAPTER

V2.0 改为：
接受优化版
→ 创建 ChapterVersion(ACCEPTED)
→ 确保 ChapterSummary 存在
→ 确保 StoryEvent / CharacterState / ForeshadowingItem 后处理完成
→ 将 StoryEvent 同步为 EventLog
→ 更新 TemporalState
→ 刷新 LiveStateCache
→ 如果章节号是 5 的倍数，自动创建 StateSnapshot
→ 项目状态 READY_FOR_NEXT_CHAPTER
→ 返回 MemoryPipelineResult

四、改造章节生成上下文
升级 ContextBuilder：

保留已有 buildChapterContext，不删除。
新增 buildChapterContextV2(projectId, chapterNo)。

ContextBuilder 2.0 必须包含：
1. 项目基础信息
2. 选中创意
3. TemporalState
4. 当前章节之前最近的 StateSnapshot
5. 最近 3-5 章 ChapterSummary
6. importance >= 4 的重要 EventLog
7. 与当前章节大纲相关的 EventLog
8. 当前人物状态 CharacterState
9. OPEN 状态的 ForeshadowingItem
10. 当前章节大纲
11. 项目约束
12. contextMeta

改造 ChapterGenerator，使其优先使用 buildChapterContextV2。
如果 V2 上下文构建失败，可以 fallback 到 V1.5 上下文。

五、API
新增以下 API：

TemporalState:
GET /api/projects/:id/temporal-state
POST /api/projects/:id/temporal-state/rebuild

EventLog:
GET /api/projects/:id/event-logs
GET /api/projects/:id/event-logs/:eventId

Snapshot:
GET /api/projects/:id/snapshots
POST /api/projects/:id/snapshots
GET /api/projects/:id/snapshots/:snapshotId

ChapterVersion:
GET /api/projects/:id/chapters/:chapterNo/versions
POST /api/projects/:id/chapters/:chapterNo/versions/:versionId/restore

LiveStateCache:
GET /api/projects/:id/live-state-cache
POST /api/projects/:id/live-state-cache/refresh

六、前端
升级项目详情页：
增加以下 Tab 或页面区域：
1. 长篇状态 / 时间态总览
2. 事件时间线
3. 人物当前态
4. 伏笔池
5. 状态快照
6. AI 日志保留

长篇状态展示：
- currentChapterNo
- globalStorySummary
- currentVolumeSummary
- currentArcSummary
- activeConflicts
- activeForeshadowing
- activeCharacters
- currentLocations
- worldState
- relationshipState

事件时间线展示：
- chapterNo
- eventType
- title
- detail
- participants
- cause
- consequence
- importance

快照页面展示：
- snapshotType
- chapterNo
- title
- summary
- createdAt
- 查看详情
- 手动创建快照

章节页增加：
1. 查看历史版本按钮
2. 版本列表
3. 版本详情
4. 恢复版本按钮
5. 接受章节后展示 MemoryPipelineResult

七、迁移脚本
新增脚本：
apps/api/scripts/migrate-v15-to-v20.ts

脚本要求：
1. 查询所有项目
2. 对没有 TemporalState 的项目创建 TemporalState
3. 将已有 StoryEvent 同步为 EventLog
4. 为已有章节生成 ChapterVersion
5. 每 5 章生成 StateSnapshot
6. 初始化 LiveStateCache
7. 脚本必须幂等，可重复执行不产生重复数据

八、Mock 模式
Mock 模式必须支持：
1. TemporalState 更新
2. EventLog 生成
3. StateSnapshot 生成
4. ChapterVersion 创建和恢复
5. LiveStateCache 刷新
6. ContextBuilder 2.0 输出

九、测试
补充测试：
1. TemporalStateService 测试
2. EventLogService 测试
3. SnapshotService 测试
4. ChapterVersionService 测试
5. MemoryPipelineService 测试
6. ContextBuilder 2.0 测试
7. acceptChapter 集成测试
8. 版本恢复测试
9. 迁移脚本幂等测试

十、验收标准
1. 新项目创建后可以初始化 TemporalState 和 LiveStateCache
2. 接受章节后自动更新 TemporalState
3. 接受章节后自动写入 EventLog
4. 接受第 5 章后自动生成 StateSnapshot
5. 每次章节内容变更都有 ChapterVersion
6. 章节页可以查看和恢复历史版本
7. 项目详情页可以查看时间态、事件时间线、快照、伏笔池
8. 章节生成使用 ContextBuilder 2.0
9. 旧 V1.5 项目可以通过迁移脚本升级
10. 不破坏 V1.5 连续生成流程
```
