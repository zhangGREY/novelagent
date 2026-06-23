# Novel Agent V2 — V2.0 到 V2.5 文档包

本目录用于指导 Novel Agent V2 从 **V2.0 长篇状态与记忆版** 升级到 **V2.5 知识库与经验驱动版**。

## V2.0 已完成基础

V2.0 已经建立长篇创作底座：

- TemporalState 时间态
- EventLog 事件日志
- StateSnapshot 状态快照
- ChapterVersion 章节版本
- LiveStateCache 即时状态缓存
- MemoryPipeline 章节接受后的记忆流水线
- ContextBuilder 2.0
- 旧项目迁移脚本
- 前端长篇状态、事件时间线、快照、版本查看与恢复

## V2.5 核心目标

V2.0 解决的是“长篇不忘”；V2.5 要解决的是“更会写”。

V2.5 的目标是引入：

1. Knowledge Base 知识库
2. Experience System 经验系统
3. Writing Template 写作模板库
4. Style Corpus 风格语料库
5. Retrieval Service 检索增强
6. Experience Evaluator 经验评估器
7. Tension Curve 张力曲线 V1
8. ContextBuilder 2.5
9. 生成前经验约束注入
10. 生成后经验评分与优化建议

## 文档清单

| 文件 | 内容 |
|---|---|
| 01-V2.5版本目标与范围.md | V2.5 的目标、边界和验收标准 |
| 02-V2.5知识库与经验系统数据模型.md | 知识库、模板库、风格库、经验库、张力曲线数据模型 |
| 03-V2.5后端服务与API设计.md | KnowledgeBaseService、ExperienceService、RetrievalService、TensionCurveService 等 |
| 04-V2.5前端交互设计.md | 知识库管理、模板库、经验规则、张力曲线、评估报告页面 |
| 05-V2.5检索增强与Prompt设计.md | ContextBuilder 2.5、RAG 检索、经验约束、评分 Prompt |
| 06-V2.5迁移计划与测试验收.md | 迁移、种子数据、测试和验收 |
| 07-Codex开发提示词.md | 可直接交给 Codex 的开发提示词 |
| Novel-Agent-V2-V2.0到V2.5完整实施方案.md | 合并版完整文档 |

## 推荐开发顺序

1. 新增知识库与经验系统数据模型。
2. 加入题材规则、写作模板、风格语料、经验规则种子数据。
3. 实现检索服务 RetrievalService。
4. 升级 ContextBuilder 2.5，把知识、模板、经验规则注入生成上下文。
5. 改造章节生成、章节自检和润色流程。
6. 实现张力曲线 V1。
7. 前端增加知识库、经验库、张力曲线、创作分析报告。
8. 完成测试、Mock、迁移和 README。
