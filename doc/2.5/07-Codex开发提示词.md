# Codex 开发提示词：Novel Agent V2 从 V2.0 升级到 V2.5

下面提示词可直接交给 Codex 使用。

---

## 主提示词

```text
当前项目是 Novel Agent V2。V2.0 已经实现完成，现在需要开发 V2.5。

V2.0 已完成：
1. TemporalState 时间态
2. EventLog 事件日志
3. StateSnapshot 状态快照
4. ChapterVersion 章节版本
5. LiveStateCache 即时状态缓存
6. MemoryPipeline 章节接受后的记忆流水线
7. ContextBuilder 2.0
8. 旧项目迁移脚本
9. 前端长篇状态、事件时间线、快照、版本查看与恢复

现在开发 V2.5：知识库与经验驱动版。

V2.5 核心目标：
让系统从“长篇不忘”升级为“更会写”，通过知识库、题材规则、写作模板、风格语料、经验规则、经验评估和张力曲线提升章节质量。

请注意：
不要开发 V3.0 的场景级生成、Writer Agent、Validator Agent、Repair Engine。
不要开发 V3.5 的 Patch、Branch、多分支世界线、多人协作。
不要引入复杂外部互联网 RAG。
不要强依赖向量数据库。第一版优先使用结构化检索、关键词检索、标签检索。
当前只做 V2.5。

必须实现以下内容：

一、数据库模型
在 Prisma schema 中新增：
1. KnowledgeEntry
2. GenreRule
3. WritingTemplate
4. StyleCorpus
5. ExperienceRule
6. ExperienceEvaluation
7. TensionCurvePoint
8. RetrievalLog
9. TemplateUsageLog

要求：
- 不删除 V2.0 已有表
- 不破坏 TemporalState、EventLog、StateSnapshot、ChapterVersion、LiveStateCache
- KnowledgeEntry 支持 system / genre / project 范围
- GenreRule 支持 genre、ruleType、priority、isActive
- WritingTemplate 支持 templateType、genre、structure、triggerTags、priority
- StyleCorpus 支持 projectId、styleName、contentType、sampleText
- ExperienceRule 支持 ruleCategory、applyStage、genre、weight
- ExperienceEvaluation 与 NovelChapter 关联
- TensionCurvePoint 与 NovelProject、NovelChapter 关联

二、种子数据
新增脚本：
apps/api/scripts/seed-v25-knowledge.ts

脚本初始化：
1. 玄幻题材规则
2. 仙侠题材规则
3. 都市题材规则
4. 悬疑题材规则
5. 末世题材规则
6. 黄金三章规则
7. 章节钩子规则
8. 爽点规则
9. 打脸模板
10. 升级突破模板
11. 拍卖会模板
12. 宗门大比模板
13. 秘境探索模板
14. 危机救场模板
15. 反派压迫模板
16. 战斗描写风格样本
17. 对话风格样本

脚本必须幂等，重复运行不重复插入。

三、后端服务
新增：
1. KnowledgeBaseService
2. GenreRuleService
3. WritingTemplateService
4. StyleCorpusService
5. ExperienceRuleService
6. RetrievalService
7. ExperienceEvaluationService
8. TensionCurveService
9. CreativeAnalysisService

职责：
- KnowledgeBaseService：管理知识条目
- GenreRuleService：按题材和阶段返回规则
- WritingTemplateService：按题材、标签和大纲匹配模板
- StyleCorpusService：返回项目或题材风格样本
- ExperienceRuleService：返回生成前、生成后、润色阶段经验规则
- RetrievalService：统一检索知识、题材规则、模板、风格、经验规则、张力曲线
- ExperienceEvaluationService：对章节做经验维度评分
- TensionCurveService：生成和查询章节张力曲线
- CreativeAnalysisService：生成项目创作分析报告

四、ContextBuilder 2.5
保留 buildChapterContextV2，不删除。
新增 buildChapterContextV25(projectId, chapterNo)。

ContextBuilder 2.5 必须在 V2.0 上下文基础上增加：
1. KnowledgeEntry
2. GenreRule
3. WritingTemplate
4. StyleCorpus
5. ExperienceRule
6. recent TensionCurvePoint
7. TensionAnalysis
8. RetrievalMeta

改造 ChapterGenerator：
- 优先使用 buildChapterContextV25
- 如果失败，fallback 到 buildChapterContextV2
- 再失败，fallback 到 V1.5 上下文

五、章节生成、自检、润色改造
1. ChapterGenerator 使用题材规则、模板、风格语料和经验约束。
2. ReviewGenerator 保留原一致性检查，同时增加经验维度评估。
3. 新增 ExperienceEvaluationService.evaluateChapter。
4. PolishGenerator 使用 ChapterReview + ExperienceEvaluation + WritingTemplate + StyleCorpus 进行润色。
5. acceptChapter 后，继续执行 V2.0 MemoryPipeline，并额外生成或更新 TensionCurvePoint。

六、API
新增 API：

Knowledge:
GET /api/knowledge
POST /api/knowledge
GET /api/knowledge/:id
PATCH /api/knowledge/:id
DELETE /api/knowledge/:id

GenreRule:
GET /api/genre-rules
POST /api/genre-rules
PATCH /api/genre-rules/:id
POST /api/genre-rules/seed

WritingTemplate:
GET /api/writing-templates
POST /api/writing-templates
PATCH /api/writing-templates/:id
POST /api/writing-templates/seed

StyleCorpus:
GET /api/style-corpus
POST /api/style-corpus
PATCH /api/style-corpus/:id

ExperienceRule:
GET /api/experience-rules
POST /api/experience-rules
PATCH /api/experience-rules/:id
POST /api/experience-rules/seed

ExperienceEvaluation:
POST /api/projects/:id/chapters/:chapterNo/experience-evaluate
GET /api/projects/:id/chapters/:chapterNo/experience-evaluation
GET /api/projects/:id/experience-evaluations

TensionCurve:
GET /api/projects/:id/tension-curve
POST /api/projects/:id/chapters/:chapterNo/tension-curve
GET /api/projects/:id/tension-analysis

CreativeAnalysis:
GET /api/projects/:id/creative-analysis
POST /api/projects/:id/creative-analysis/generate

七、前端
新增或升级页面：
1. 知识库页面
2. 题材规则页面
3. 写作模板页面
4. 风格语料页面
5. 经验规则页面
6. 章节页经验评分区域
7. 项目详情页张力曲线 Tab
8. 项目详情页创作分析 Tab

章节页增加：
- 经验总分
- 爽点分
- 冲突分
- 节奏分
- 钩子分
- 人物分
- 商业化分
- 问题列表
- 改进建议
- 命中规则
- 使用模板
- 基于经验建议重新润色按钮

项目详情页增加：
- 张力曲线折线图
- 最近张力趋势
- 创作分析报告
- 后续 3-5 章创作建议

八、Mock 模式
Mock 模式必须支持：
1. 默认题材规则
2. 默认写作模板
3. 默认经验规则
4. ContextBuilder 2.5 检索结果
5. ExperienceEvaluation
6. TensionCurvePoint
7. CreativeAnalysisReport

九、测试
补充测试：
1. GenreRuleService 测试
2. WritingTemplateService 测试
3. RetrievalService 测试
4. ExperienceEvaluationService 测试
5. TensionCurveService 测试
6. ContextBuilder 2.5 测试
7. ChapterGenerator 使用 V2.5 上下文测试
8. PolishGenerator 使用经验评分测试
9. seed-v25-knowledge 幂等测试

十、验收标准
1. 可以初始化默认题材规则、模板、经验规则
2. 章节生成前使用 ContextBuilder 2.5
3. 章节生成会注入题材规则、模板、风格和经验约束
4. 章节页可以查看经验评分
5. 润色可以参考经验评分和模板建议
6. 接受章节后生成张力曲线点
7. 项目详情页可以查看张力曲线
8. 项目详情页可以生成创作分析报告
9. 系统不破坏 V2.0 时间态能力
10. Mock 模式可以完整演示
```
