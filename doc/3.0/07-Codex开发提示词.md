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
