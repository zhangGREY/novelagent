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
