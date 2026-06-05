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
