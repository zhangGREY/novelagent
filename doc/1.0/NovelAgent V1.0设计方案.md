# Novel Agent V2 当前现状到 V1.0 详细设计实现方案

## 1. 版本目标

### 1.1 当前阶段判断

当前系统已经完成了小说 Agent V1.0 MVP 的主体能力，包括：

* 项目创建
* 创意方案生成
* 创意方案选择
* 世界观生成
* 人物卡生成
* 前 30 章大纲生成
* 第一章正文生成
* 章节自检 API
* 章节润色 API
* 项目状态字段
* AI 生成日志
* Mock LLM / OpenAI 调用
* 基础 ContextBuilder

但当前系统还不是完整 V1.0，因为缺少几个发布版必须能力：

1. NovelOrchestrator 统一编排未实现
2. 状态前置校验未实现
3. 项目列表页未实现
4. 章节页自检结果展示不完整
5. 章节页优化版对比视图不完整
6. 项目详情页缺少 AI 日志查看
7. 大纲编辑 API 已有，但前端 UI 未实现
8. 测试用例缺失
9. README 和启动说明不完整

### 1.2 V1.0 目标

V1.0 的目标不是增加长篇记忆、分支、Patch、知识库等大功能，而是把当前已有的 V0.0-V0.8 能力收口成一个可发布、可演示、可恢复、可测试的 MVP。

V1.0 最终用户路径必须完整：

```text
首页创建小说项目
  ↓
生成 3 个创意方案
  ↓
用户选择一个方案
  ↓
生成世界观
  ↓
生成人物卡
  ↓
生成前 30 章大纲
  ↓
用户确认或编辑大纲
  ↓
生成第一章正文
  ↓
执行章节自检
  ↓
生成优化版正文
  ↓
用户接受优化版
  ↓
项目进入 READY_FOR_NEXT_CHAPTER
```

---

# 2. V1.0 范围边界

## 2.1 V1.0 必须做

| 模块   | 必须完成内容                |
| ---- | --------------------- |
| 后端编排 | NovelOrchestrator     |
| 状态控制 | 每个生成 API 的前置状态校验      |
| 项目管理 | 项目列表页 `/projects`     |
| 章节页面 | 自检展示、润色展示、原文/优化版对比    |
| 项目详情 | AI 日志查看 Tab           |
| 大纲编辑 | 单章大纲编辑 UI             |
| 测试   | 核心 API 流程测试和非法状态测试    |
| 文档   | README、启动说明、V1.0 功能说明 |

## 2.2 V1.0 不做

以下内容不要放进 V1.0，避免开发范围失控：

```text
连续多章生成
章节摘要
人物状态系统
事件日志
伏笔库
Temporal State
RAG 知识库
经验系统
场景级生成
Patch Engine
Branch 分支
多人协作
API 开放平台
```

这些放到 V1.5 以后。

---

# 3. 当前到 V1.0 的开发任务总览

## 3.1 优先级 P0：必须完成

```text
1. 实现 NovelOrchestrator
2. 实现状态前置校验
3. 补齐章节页：自检结果展示、优化版正文展示、接受优化版
4. 实现项目列表页 `/projects`
5. 项目详情页增加 AI 日志查看
```

## 3.2 优先级 P1：发布前必须完成

```text
6. 实现大纲编辑 UI
7. 补齐 loading、error、empty 状态
8. 补充核心 API 测试
9. 补充状态机非法调用测试
```

## 3.3 优先级 P2：发布体验优化

```text
10. README 完善
11. Mock 模式演示流程说明
12. UI 样式统一
13. 项目状态中文展示
14. 失败状态重试入口
```

---

# 4. 后端详细设计

## 4.1 NovelOrchestrator 统一编排

### 4.1.1 设计目标

当前各生成 API 是分散调用：

```text
ConceptGenerator
SettingGenerator
CharacterGenerator
OutlineGenerator
ChapterGenerator
ReviewGenerator
PolishGenerator
```

V1.0 要增加一个统一编排层：

```text
NovelOrchestrator
```

它不替代现有 Generator，而是统一管理流程、状态、日志和异常。

### 4.1.2 建议文件位置

```text
apps/api/src/services/NovelOrchestrator.ts
```

### 4.1.3 核心职责

```text
1. 统一控制项目状态流转
2. 统一调用各阶段 Generator
3. 每一步执行前做状态校验
4. 每一步失败时更新 FAILED 状态
5. 支持单步执行
6. 支持一键执行后续流程
7. 方便后续 V1.5 扩展连续生成
```

### 4.1.4 需要实现的方法

```ts
export class NovelOrchestrator {
  async generateConcepts(projectId: string): Promise<void>

  async selectConcept(
    projectId: string,
    conceptId: string
  ): Promise<void>

  async generateSetting(projectId: string): Promise<void>

  async generateCharacters(projectId: string): Promise<void>

  async generateOutline(projectId: string): Promise<void>

  async generateFirstChapter(projectId: string): Promise<void>

  async reviewChapter(
    projectId: string,
    chapterNo: number
  ): Promise<void>

  async polishChapter(
    projectId: string,
    chapterNo: number
  ): Promise<void>

  async acceptChapter(
    projectId: string,
    chapterNo: number
  ): Promise<void>

  async runMvpFlow(projectId: string): Promise<void>
}
```

### 4.1.5 runMvpFlow 说明

`runMvpFlow` 不一定在前端默认暴露，但后端要预留。

它用于开发测试和后续“一键生成完整方案”。

逻辑：

```ts
async runMvpFlow(projectId: string) {
  await this.generateConcepts(projectId)

  // 注意：创意选择需要用户介入，所以这里不能自动 select
  // 如果后续支持自动选择推荐方案，可再扩展 autoSelectConcept

  return
}
```

V1.0 阶段建议不要自动跨过“选择创意”这个用户决策点。

---

## 4.2 状态前置校验设计

### 4.2.1 当前问题

现在状态字段已经存在，但各 API 没有严格校验项目当前状态，导致可能出现：

```text
没有选择创意就生成世界观
没有人物卡就生成大纲
没有章节正文就自检
没有自检结果就润色
```

这会破坏数据一致性。

### 4.2.2 新增状态校验工具

建议新增：

```text
apps/api/src/services/ProjectStateGuard.ts
```

### 4.2.3 状态校验方法

```ts
export class ProjectStateGuard {
  static assertProjectInStatus(
    project: NovelProject,
    allowedStatuses: ProjectStatus[],
    action: string
  ) {
    if (!allowedStatuses.includes(project.status)) {
      throw new AppError(
        ErrorCode.INVALID_PROJECT_STATE,
        `当前项目状态为 ${project.status}，不能执行操作：${action}`
      )
    }
  }
}
```

### 4.2.4 各操作允许状态

| 操作    | 允许状态                                                                                         |
| ----- | -------------------------------------------------------------------------------------------- |
| 生成创意  | INIT、FAILED                                                                                  |
| 选择创意  | CONCEPT_GENERATED                                                                            |
| 生成世界观 | CONCEPT_SELECTED                                                                             |
| 生成人物  | SETTING_GENERATED                                                                            |
| 生成大纲  | CHARACTER_GENERATED                                                                          |
| 生成章节  | OUTLINE_GENERATED、READY_FOR_NEXT_CHAPTER                                                     |
| 章节自检  | CHAPTER_GENERATED                                                                            |
| 章节润色  | CHAPTER_REVIEWED                                                                             |
| 接受优化版 | CHAPTER_POLISHED                                                                             |
| 编辑大纲  | OUTLINE_GENERATED、CHAPTER_GENERATED、CHAPTER_REVIEWED、CHAPTER_POLISHED、READY_FOR_NEXT_CHAPTER |
| 添加约束  | 任意非删除状态                                                                                      |
| 查询数据  | 不限制                                                                                          |

### 4.2.5 状态失败处理

每个阶段执行失败时：

```ts
await ProjectService.updateStatus(projectId, "FAILED")
```

并记录：

```text
失败阶段
错误消息
原始 prompt
原始 response
```

如果有更细状态字段，可增加：

```text
failed_stage
last_error_message
```

V1.0 如果不改数据库，也可以先写入 `AiGenerationLog`。

---

## 4.3 API 层改造

### 4.3.1 当前 API 不要删除

保持已有 API：

```text
POST /api/projects/:id/concepts/generate
POST /api/projects/:id/concepts/:conceptId/select
POST /api/projects/:id/settings/generate
POST /api/projects/:id/characters/generate
POST /api/projects/:id/outlines/generate
POST /api/projects/:id/chapters/generate
POST /api/projects/:id/chapters/:chapterNo/review
POST /api/projects/:id/chapters/:chapterNo/polish
POST /api/projects/:id/chapters/:chapterNo/accept
```

但内部实现改为调用 `NovelOrchestrator`。

### 4.3.2 示例改造

原来：

```ts
fastify.post('/api/projects/:id/settings/generate', async (request, reply) => {
  return SettingGenerator.generate(projectId)
})
```

改为：

```ts
fastify.post('/api/projects/:id/settings/generate', async (request, reply) => {
  const { id } = request.params as { id: string }
  await novelOrchestrator.generateSetting(id)
  return reply.send({
    success: true
  })
})
```

### 4.3.3 新增一键流程 API，可选

V1.0 可以新增但不放前端主入口：

```http
POST /api/projects/:id/flow/run-mvp
```

用途：

```text
开发联调
Mock 模式演示
自动化测试
```

---

# 5. 前端详细设计

## 5.1 项目列表页 `/projects`

### 5.1.1 当前状态

后端 `GET /api/projects` 已实现，但前端 `/projects` 未实现。

### 5.1.2 页面目标

用户能查看所有项目，并继续创作。

### 5.1.3 路由

```text
apps/web/app/projects/page.tsx
```

### 5.1.4 页面展示字段

```text
项目标题
题材 genre
风格 style
篇幅 length_type
当前状态 status
创建时间
更新时间
继续创作按钮
查看详情按钮
```

### 5.1.5 状态中文映射

```ts
const statusTextMap = {
  INIT: "待生成创意",
  CONCEPT_GENERATING: "创意生成中",
  CONCEPT_GENERATED: "待选择创意",
  CONCEPT_SELECTED: "已选择创意",
  SETTING_GENERATING: "世界观生成中",
  SETTING_GENERATED: "世界观已生成",
  CHARACTER_GENERATING: "人物生成中",
  CHARACTER_GENERATED: "人物已生成",
  OUTLINE_GENERATING: "大纲生成中",
  OUTLINE_GENERATED: "大纲已生成",
  CHAPTER_GENERATING: "章节生成中",
  CHAPTER_GENERATED: "章节已生成",
  CHAPTER_REVIEWING: "章节自检中",
  CHAPTER_REVIEWED: "章节已自检",
  CHAPTER_POLISHING: "章节润色中",
  CHAPTER_POLISHED: "章节已润色",
  READY_FOR_NEXT_CHAPTER: "可继续生成下一章",
  FAILED: "生成失败"
}
```

### 5.1.6 继续创作跳转逻辑

```ts
function getContinueUrl(project) {
  switch (project.status) {
    case "INIT":
    case "CONCEPT_GENERATING":
    case "CONCEPT_GENERATED":
      return `/projects/${project.id}/concepts`

    case "CONCEPT_SELECTED":
    case "SETTING_GENERATING":
    case "SETTING_GENERATED":
    case "CHARACTER_GENERATING":
    case "CHARACTER_GENERATED":
    case "OUTLINE_GENERATING":
    case "OUTLINE_GENERATED":
      return `/projects/${project.id}/outline`

    case "CHAPTER_GENERATING":
    case "CHAPTER_GENERATED":
    case "CHAPTER_REVIEWING":
    case "CHAPTER_REVIEWED":
    case "CHAPTER_POLISHING":
    case "CHAPTER_POLISHED":
    case "READY_FOR_NEXT_CHAPTER":
      return `/projects/${project.id}/chapters/1`

    default:
      return `/projects/${project.id}`
  }
}
```

---

## 5.2 章节页增强

### 5.2.1 当前状态

章节页已有正文展示，支持自检、润色、接受，但缺少：

```text
自检结果展示
优化版正文展示
原文 / 优化版对比
改进说明展示
```

### 5.2.2 路由

```text
apps/web/app/projects/[id]/chapters/[chapterNo]/page.tsx
```

### 5.2.3 页面结构

建议分为 5 个区域：

```text
1. 章节基础信息
2. 原始正文
3. 自检结果
4. 优化版正文
5. 操作按钮
```

### 5.2.4 自检结果展示

展示字段：

```text
总分 overall_score
人物一致性 character_consistency
世界观一致性 world_consistency
剧情逻辑 plot_logic
节奏控制 rhythm
冲突强度 conflict_strength
爽点密度 爽点_score
伏笔处理 foreshadowing
结尾钩子 ending_hook
问题列表 problems
优化建议 suggestions
```

### 5.2.5 自检 UI 建议

每个维度用卡片展示：

```text
维度名称
评分
问题
建议
```

例如：

```text
人物一致性：85 分
问题：主角隐忍性格基本一致，但反击略突然
建议：增加主角观察敌人弱点的细节
```

### 5.2.6 优化版正文展示

如果 `polished_content` 存在，展示：

```text
优化版正文
接受优化版按钮
重新润色按钮
```

### 5.2.7 原文 / 优化版对比

V1.0 不需要复杂 diff 算法，可以先做左右对比：

```text
左侧：原始正文 content
右侧：优化版正文 polished_content
```

后续 V1.5 或 V2.0 再做段落级 diff。

### 5.2.8 操作按钮状态

| 当前状态                   | 可显示按钮                       |
| ---------------------- | --------------------------- |
| CHAPTER_GENERATED      | 执行自检                        |
| CHAPTER_REVIEWED       | 生成优化版                       |
| CHAPTER_POLISHED       | 接受优化版、重新润色                  |
| READY_FOR_NEXT_CHAPTER | 继续生成下一章，V1.0 可禁用或提示 V1.5 支持 |

V1.0 中“继续生成下一章”可以先显示但禁用：

```text
继续生成下一章（V1.5 支持）
```

---

## 5.3 项目详情页增加 AI 日志

### 5.3.1 当前状态

后端 `GET /api/projects/:id/logs` 已实现，但前端未展示。

### 5.3.2 路由

```text
apps/web/app/projects/[id]/page.tsx
```

### 5.3.3 页面 Tab

项目详情页建议改为 Tab：

```text
基础信息
创意方案
设定与人物
章节大纲
已生成章节
项目约束
AI 日志
```

### 5.3.4 AI 日志展示字段

```text
stage
model_name
success
error_message
created_at
prompt
raw_response
parsed_result
```

### 5.3.5 日志展示策略

默认只展示摘要：

```text
阶段
是否成功
模型
创建时间
错误信息
```

点击展开后显示：

```text
Prompt
Raw Response
Parsed Result
```

避免页面太长。

---

## 5.4 大纲编辑 UI

### 5.4.1 当前状态

后端已有：

```http
PATCH /api/projects/:id/outlines/:outlineId
```

前端没有 UI。

### 5.4.2 目标

V1.0 支持用户编辑单章大纲。

### 5.4.3 页面位置

在设定与大纲页：

```text
apps/web/app/projects/[id]/outline/page.tsx
```

每一章大纲卡片增加：

```text
编辑按钮
保存按钮
取消按钮
```

### 5.4.4 可编辑字段

```text
chapter_title
chapter_goal
main_event
conflict
character_change
foreshadowing
hook
expected_word_count
```

### 5.4.5 保存逻辑

调用：

```http
PATCH /api/projects/:id/outlines/:outlineId
```

保存成功后刷新当前大纲列表。

### 5.4.6 注意事项

V1.0 只做单章编辑，不做：

```text
拖拽排序
批量重排
重新生成某一卷
从第 N 章开始重构大纲
```

---

# 6. 错误处理和用户提示

## 6.1 后端错误码

确认已有：

```ts
ErrorCode.INVALID_PROJECT_STATE
```

V1.0 要真正使用它。

建议错误响应格式统一：

```json
{
  "success": false,
  "error": {
    "code": "INVALID_PROJECT_STATE",
    "message": "当前项目状态为 INIT，不能执行操作：生成大纲"
  }
}
```

## 6.2 前端错误展示

所有生成按钮调用失败时展示：

```text
错误提示
当前状态
建议下一步操作
```

例如：

```text
当前还没有选择创意方案，不能生成世界观。请先进入创意方案页选择一个方案。
```

## 6.3 Loading 状态

所有 AI 生成操作必须有 loading：

```text
生成创意中
生成世界观中
生成人物中
生成大纲中
生成章节中
自检中
润色中
```

禁止用户重复点击按钮。

## 6.4 Empty 状态

页面没有数据时显示引导：

```text
暂无创意方案，请点击生成
暂无大纲，请先生成世界观和人物
暂无章节，请先生成第一章
暂无日志
```

---

# 7. 测试设计

## 7.1 后端 API 测试

建议新增测试目录：

```text
apps/api/test/
```

核心测试文件：

```text
project.test.ts
concept.test.ts
flow.test.ts
state-guard.test.ts
chapter.test.ts
```

## 7.2 必测流程

### 7.2.1 正向流程测试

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
接受优化版
```

### 7.2.2 状态非法测试

```text
INIT 状态下生成世界观，应失败
CONCEPT_GENERATED 状态下直接生成大纲，应失败
OUTLINE_GENERATED 状态下直接润色章节，应失败
CHAPTER_GENERATED 状态下直接接受优化版，应失败
```

### 7.2.3 数据存在性测试

每一步完成后检查数据库：

```text
生成创意后 NovelConcept 数量为 3
选择创意后 selected_concept_id 不为空
生成世界观后 WorldSetting 存在
生成人物后 CharacterCard 数量大于 0
生成大纲后 NovelOutline 数量大于 0
生成章节后 NovelChapter 存在
自检后 ChapterReview 存在
润色后 polished_content 存在
接受后 final_content 存在
```

## 7.3 前端手动验收用例

```text
1. 打开首页，创建玄幻小说项目
2. 自动跳转创意方案页
3. 点击生成创意，出现 3 个方案
4. 选择方案
5. 跳转设定与大纲页
6. 生成世界观和人物
7. 生成大纲
8. 编辑第一章大纲并保存
9. 生成第一章
10. 进入章节页
11. 查看正文
12. 点击自检
13. 查看 8 维度评分
14. 点击润色
15. 查看优化版正文
16. 接受优化版
17. 返回项目详情
18. 查看 AI 日志
19. 返回项目列表
20. 点击继续创作能进入正确页面
```

---

# 8. V1.0 数据结构是否需要变更

## 8.1 建议不做大规模 schema 变更

当前数据库模型已经覆盖 V1.0：

```text
NovelProject
NovelConcept
WorldSetting
CharacterCard
NovelOutline
NovelChapter
ChapterReview
ProjectConstraint
AiGenerationLog
```

V1.0 不需要新增复杂表。

## 8.2 可选新增字段

如果当前没有以下字段，可以考虑补充，但不是强制：

```text
NovelProject.failed_stage
NovelProject.last_error_message
NovelProject.last_generated_chapter_no
```

如果不想改 schema，失败信息可以先记录到 `AiGenerationLog`。

---

# 9. Codex 开发任务拆解

## 任务 1：实现 NovelOrchestrator

### 目标

新增统一编排器，统一调用现有 Generator，并负责状态流转、状态校验、失败处理。

### 开发要求

```text
1. 新建 apps/api/src/services/NovelOrchestrator.ts
2. 注入或引用 ProjectService、各 Generator、ProjectStateGuard
3. 实现 generateConcepts、selectConcept、generateSetting、generateCharacters、generateOutline、generateFirstChapter、reviewChapter、polishChapter、acceptChapter
4. 每个方法执行前读取项目并校验状态
5. 执行中更新 xxx_GENERATING / xxx_REVIEWING / xxx_POLISHING 状态
6. 成功后更新对应完成状态
7. 失败后更新 FAILED 状态，并抛出 AppError
8. 不删除现有 Generator
```

---

## 任务 2：实现 ProjectStateGuard

### 目标

防止用户在错误状态下调用生成 API。

### 开发要求

```text
1. 新建 apps/api/src/services/ProjectStateGuard.ts
2. 实现 assertProjectInStatus 方法
3. 使用 ErrorCode.INVALID_PROJECT_STATE
4. 在 NovelOrchestrator 中统一调用
5. 补充状态非法测试
```

---

## 任务 3：改造现有 routes 调用 Orchestrator

### 目标

让所有生成 API 统一走 Orchestrator。

### 涉及文件

```text
concept.routes.ts
setting.routes.ts
character.routes.ts
outline.routes.ts
chapter.routes.ts
review.routes.ts
```

### 开发要求

```text
1. 保持 API 路径不变
2. 内部调用 NovelOrchestrator
3. 保持响应格式一致
4. 不破坏前端已有调用
```

---

## 任务 4：实现项目列表页

### 目标

新增 `/projects` 页面。

### 开发要求

```text
1. 新建 apps/web/app/projects/page.tsx
2. 调用 GET /api/projects
3. 列表展示项目标题、题材、风格、篇幅、状态、更新时间
4. 增加“继续创作”和“查看详情”按钮
5. 根据项目状态跳转到正确页面
6. 增加空状态和 loading 状态
```

---

## 任务 5：增强章节页

### 目标

补齐章节自检和润色结果展示。

### 开发要求

```text
1. 修改 apps/web/app/projects/[id]/chapters/[chapterNo]/page.tsx
2. 展示章节原文 content
3. 展示 ChapterReview 的 overall_score
4. 展示 8 维度自检结果
5. 展示 problems 和 suggestions
6. 展示 polished_content
7. 增加原文/优化版左右对比
8. 增加接受优化版按钮
9. 增加重新自检、重新润色按钮
10. 根据项目状态控制按钮可用性
```

---

## 任务 6：项目详情页增加 AI 日志

### 目标

项目详情页可以查看生成日志。

### 开发要求

```text
1. 修改 apps/web/app/projects/[id]/page.tsx
2. 增加 AI 日志 Tab
3. 调用 GET /api/projects/:id/logs
4. 展示 stage、model_name、success、error_message、created_at
5. 支持展开查看 prompt、raw_response、parsed_result
6. 增加暂无日志空状态
```

---

## 任务 7：实现大纲编辑 UI

### 目标

支持前端编辑单章大纲。

### 开发要求

```text
1. 修改 apps/web/app/projects/[id]/outline/page.tsx
2. 每个章节大纲卡片增加编辑按钮
3. 编辑状态下展示 input / textarea
4. 支持编辑 chapter_title、chapter_goal、main_event、conflict、character_change、foreshadowing、hook、expected_word_count
5. 保存时调用 PATCH /api/projects/:id/outlines/:outlineId
6. 保存成功后刷新大纲
7. 支持取消编辑
```

---

## 任务 8：补充测试

### 目标

为 V1.0 发布提供基础保障。

### 开发要求

```text
1. 新增后端测试目录 apps/api/test
2. 使用项目当前测试框架，如果没有测试框架，则引入 vitest
3. 覆盖项目创建、创意生成、选择创意、世界观生成、人物生成、大纲生成、章节生成、自检、润色、接受优化版
4. 覆盖非法状态调用
5. Mock LLM 模式下测试必须稳定通过
```

---

## 任务 9：完善 README

### 目标

让项目可以被快速启动和演示。

### README 至少包含

```text
项目介绍
V1.0 功能说明
技术栈
环境变量
Mock 模式启动
OpenAI 模式启动
数据库初始化
本地开发启动
V1.0 演示流程
常见问题
```

---

# 10. V1.0 验收标准

## 10.1 功能验收

```text
1. 用户能从首页创建项目
2. 用户能生成 3 个创意方案
3. 用户能选择一个创意方案
4. 系统能生成世界观
5. 系统能生成人物卡
6. 系统能生成前 30 章大纲
7. 用户能编辑单章大纲
8. 系统能生成第一章正文
9. 系统能执行章节自检
10. 前端能完整展示自检结果
11. 系统能生成优化版正文
12. 前端能展示原文和优化版对比
13. 用户能接受优化版
14. 项目能进入 READY_FOR_NEXT_CHAPTER
15. 用户能查看项目列表
16. 用户能从项目列表继续创作
17. 用户能查看 AI 日志
```

## 10.2 状态验收

```text
1. 没有选择创意时，不能生成世界观
2. 没有世界观时，不能生成人物
3. 没有人物时，不能生成大纲
4. 没有大纲时，不能生成章节
5. 没有章节正文时，不能自检
6. 没有自检结果时，不能润色
7. 没有优化版时，不能接受优化版
8. 非法调用返回 INVALID_PROJECT_STATE
```

## 10.3 体验验收

```text
1. 所有 AI 生成按钮都有 loading
2. 所有失败都有错误提示
3. 所有空数据都有空状态
4. 页面刷新后数据不丢失
5. 用户可以从项目列表恢复历史项目
6. Mock 模式可以完整演示
```

## 10.4 测试验收

```text
1. 核心流程测试通过
2. 非法状态测试通过
3. Mock 模式测试稳定
4. 不破坏已有 API
```

---

# 11. 推荐开发顺序

## 第 1 天：后端状态和编排

```text
1. ProjectStateGuard
2. NovelOrchestrator
3. routes 改造
4. 状态非法测试
```

## 第 2 天：章节页和项目列表

```text
1. 项目列表页
2. 章节页自检结果展示
3. 章节页优化版展示
4. 原文/优化版对比
```

## 第 3 天：项目详情和大纲编辑

```text
1. 项目详情页 AI 日志 Tab
2. 大纲编辑 UI
3. 页面 loading / error / empty 状态
```

## 第 4 天：测试和文档

```text
1. 核心 API 测试
2. V1.0 手动验收
3. README
4. 修复联调问题
```

---

# 12. 给 Codex 的完整开发提示词

```text
当前项目是 Novel Agent V2，目标是从当前约 85% 完成状态收口到 V1.0 MVP 发布版。

请不要开发 V1.5、V2.0、V3.0、V3.5 的长篇记忆、知识库、场景级生成、Patch、Branch 等功能。当前只做 V1.0 收口。

当前已完成：
- 项目创建 API
- 创意生成 API
- 创意选择 API
- 世界观生成 API
- 人物卡生成 API
- 前 30 章大纲生成 API
- 第一章正文生成 API
- 章节自检 API
- 章节润色 API
- 接受优化版 API
- 项目约束 API
- AI 日志 API
- 数据库模型
- 各 Generator
- ContextBuilder
- Mock LLM / OpenAI LLMClient
- 首页、创意方案页、设定与大纲页、基础章节页、基础项目详情页

当前缺口：
1. NovelOrchestrator 未实现
2. 状态前置校验未实现
3. 项目列表页 /projects 未实现
4. 章节页缺少自检结果展示
5. 章节页缺少优化版正文展示和原文/优化版对比
6. 项目详情页缺少 AI 日志查看
7. 大纲编辑 API 已有，但前端 UI 未实现
8. 测试用例缺失
9. README 不完整

请按以下顺序开发：

一、后端
1. 新建 apps/api/src/services/ProjectStateGuard.ts
   - 实现 assertProjectInStatus(project, allowedStatuses, action)
   - 非法状态抛出 AppError(ErrorCode.INVALID_PROJECT_STATE)

2. 新建 apps/api/src/services/NovelOrchestrator.ts
   - 实现 generateConcepts
   - 实现 selectConcept
   - 实现 generateSetting
   - 实现 generateCharacters
   - 实现 generateOutline
   - 实现 generateFirstChapter
   - 实现 reviewChapter
   - 实现 polishChapter
   - 实现 acceptChapter
   - 每个方法执行前校验状态
   - 每个方法执行时更新生成中状态
   - 每个方法成功后更新完成状态
   - 失败后更新 FAILED，并记录错误日志

3. 改造现有 routes
   - 保持 API 路径不变
   - 内部统一调用 NovelOrchestrator
   - 不破坏前端已有调用

状态规则：
- 生成创意：INIT、FAILED
- 选择创意：CONCEPT_GENERATED
- 生成世界观：CONCEPT_SELECTED
- 生成人物：SETTING_GENERATED
- 生成大纲：CHARACTER_GENERATED
- 生成章节：OUTLINE_GENERATED、READY_FOR_NEXT_CHAPTER
- 章节自检：CHAPTER_GENERATED
- 章节润色：CHAPTER_REVIEWED
- 接受优化版：CHAPTER_POLISHED

二、前端
4. 新建 /projects 项目列表页
   - 调用 GET /api/projects
   - 展示项目标题、题材、风格、篇幅、状态、更新时间
   - 支持继续创作
   - 根据项目状态跳转到正确页面
   - 增加 loading、empty、error 状态

5. 增强章节页
   - 展示章节正文
   - 展示自检总分
   - 展示 8 维度自检结果
   - 展示问题列表和优化建议
   - 展示优化版正文 polished_content
   - 增加原文/优化版左右对比
   - 增加接受优化版按钮
   - 根据项目状态控制按钮可用性

6. 项目详情页增加 AI 日志 Tab
   - 调用 GET /api/projects/:id/logs
   - 展示 stage、model_name、success、error_message、created_at
   - 支持展开查看 prompt、raw_response、parsed_result

7. 设定与大纲页增加大纲编辑 UI
   - 每章大纲卡片增加编辑按钮
   - 支持编辑 chapter_title、chapter_goal、main_event、conflict、character_change、foreshadowing、hook、expected_word_count
   - 保存调用 PATCH /api/projects/:id/outlines/:outlineId

三、测试
8. 新增或补充 API 测试
   - 测试完整正向流程
   - 测试非法状态调用
   - Mock 模式下测试必须稳定通过

四、文档
9. 完善 README
   - 项目介绍
   - V1.0 功能
   - 环境变量
   - Mock 模式启动
   - OpenAI 模式启动
   - 数据库初始化
   - 演示流程

验收标准：
1. 用户从首页可以完整走通：创建项目 → 生成创意 → 选择创意 → 生成世界观 → 生成人物 → 生成大纲 → 编辑大纲 → 生成第一章 → 自检 → 润色 → 接受优化版。
2. 项目列表页可以查看和继续创作。
3. 项目详情页可以查看 AI 日志。
4. 非法状态调用会返回 INVALID_PROJECT_STATE。
5. Mock 模式可以完整演示。
6. 测试通过。
```

---

# 13. 最终结论

当前不要继续扩展长篇能力，先做 V1.0 收口。

V1.0 的本质是：

```text
把已经完成的生成能力，包装成一个稳定、可控、可恢复、可演示的产品闭环。
```

最关键的三个开发点是：

```text
1. NovelOrchestrator
2. 状态前置校验
3. 章节页完整展示自检与润色结果
```

这三个做完，小说 Agent V2 才真正从“一堆可用 API”变成“一个可发布的 AI 主创产品”。
