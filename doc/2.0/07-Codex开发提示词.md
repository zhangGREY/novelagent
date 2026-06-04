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
