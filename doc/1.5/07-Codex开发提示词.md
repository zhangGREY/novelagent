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
