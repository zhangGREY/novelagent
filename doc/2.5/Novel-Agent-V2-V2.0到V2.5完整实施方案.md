# Novel Agent V2 — V2.0 到 V2.5 完整实施方案



---

# README.md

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



---

# 01-V2.5版本目标与范围.md

# V2.5 版本目标与范围

## 1. 版本定位

V2.0 已经完成长篇状态与记忆能力，核心是让系统“记得住”：

```text
TemporalState
EventLog
StateSnapshot
ChapterVersion
LiveStateCache
ContextBuilder 2.0
```
V2.5 的定位是让系统“更会写”。

也就是从：

```text
长篇连续生成 + 状态一致
```

升级为：

```text
长篇连续生成 + 状态一致 + 符合网文经验 + 有节奏控制 + 能引用模板和风格
```

一句话定义：

```text
V2.5 = 知识库 + 经验系统 + 检索增强 + 张力曲线 V1。
```

---

## 2. V2.5 要解决的问题

### 2.1 内容能连续，但商业网文感不稳定

V2.0 能保证角色、事件、伏笔不容易丢，但章节可能仍存在：

```text
爽点不足
冲突不够强
反派压迫感弱
章节钩子不够
铺垫太长
升级节奏不清晰
开篇吸引力不足
```

V2.5 要加入网文经验系统，让生成前有规则、生成后有评估。

---

### 2.2 不同题材缺少题材经验

玄幻、仙侠、都市、悬疑、末世、科幻写法不同。

V2.5 要建立题材知识库，例如：

```text
玄幻：等级体系、宗门、秘境、拍卖会、炼丹、打脸、越级挑战
仙侠：修真境界、法宝、洞府、因果、宗门、天劫
都市：职场、商战、神豪、医术、家族、反转
悬疑：线索、误导、证据、反转、动机、时间线
末世：资源、庇护所、异能、尸潮、团队、生存压力
```

---

### 2.3 缺少写作模板

当前生成主要依赖 Prompt 和上下文，缺少可复用的结构模板。

V2.5 要建立写作模板库：

```text
打脸模板
升级模板
拍卖会模板
宗门大比模板
秘境探索模板
危机救场模板
反派压迫模板
结尾钩子模板
黄金三章模板
```

---

### 2.4 缺少风格稳定性

同一本小说生成多章后，语言风格可能漂移。

V2.5 要建立风格语料和风格约束：

```text
作者风格
叙述语气
对话风格
战斗描写风格
情绪渲染风格
节奏密度
常用句式
禁用风格
```

---

### 2.5 缺少张力曲线

V2.0 知道故事状态，但不知道章节节奏是否合理。

V2.5 要建立张力曲线 V1：

```text
冲突强度
爽点强度
危机程度
信息量
情绪波动
结尾钩子强度
```

通过曲线判断：

```text
最近几章是否太平
当前是否需要冲突升级
是否需要回收伏笔
是否需要安排小高潮
是否需要降低信息密度
```

---

## 3. V2.5 必须实现内容

```text
1. KnowledgeEntry 知识库基础表
2. GenreRule 题材规则库
3. WritingTemplate 写作模板库
4. StyleCorpus 风格语料库
5. ExperienceRule 经验约束库
6. ExperienceEvaluation 经验评估结果
7. TensionCurvePoint 张力曲线点
8. RetrievalLog 检索日志
9. TemplateUsageLog 模板使用日志
10. RetrievalService 检索服务
11. ExperienceEvaluationService 经验评估服务
12. TensionCurveService 张力曲线服务
13. ContextBuilder 2.5
14. ReviewGenerator 2.5
15. PolishGenerator 2.5
16. 前端知识库与经验系统页面
17. 前端张力曲线展示
18. 前端创作分析报告
```

---

## 4. V2.5 不做内容

V2.5 不做：

```text
复杂向量数据库必选依赖
外部互联网 RAG
自动学习读者评论
场景级生成循环
Writer Agent / Validator Agent / Repair Engine
Patch Agent
Branch 多分支世界线
多人协作权限
平台开放 API
复杂知识图谱可视化
```

说明：V2.5 可以预留向量检索接口，但第一版优先做结构化检索和关键词检索，降低复杂度。

---

## 5. V2.5 与后续版本关系

```text
V2.0：长篇状态与记忆
V2.5：知识经验和张力曲线
V3.0：场景级反应式生成
V3.5：Patch、Branch、版本、协作
```

V2.5 是 V3.0 的前置基础。

没有经验系统和张力曲线，V3.0 的场景规划会缺少判断依据。

---

## 6. V2.5 验收标准

### 6.1 功能验收

```text
1. 可以维护题材规则库
2. 可以维护写作模板库
3. 可以维护风格语料库
4. 可以维护经验规则库
5. 章节生成前会检索相关规则、模板和风格
6. 章节自检会输出经验维度评分
7. 章节润色会参考经验评分和模板建议
8. 接受章节后会记录张力曲线点
9. 项目详情页可以查看张力曲线
10. 项目详情页可以查看创作分析报告
```

### 6.2 质量验收

```text
1. 玄幻章节能自动引用玄幻题材规则
2. 打脸、升级、拍卖会等情节能引用对应模板
3. 连续章节的节奏曲线可见
4. 自检能指出爽点不足、冲突不足、钩子不足等问题
5. 润色版能基于经验建议提升冲突和节奏
```

### 6.3 工程验收

```text
1. 不破坏 V2.0 的 TemporalState 和 MemoryPipeline
2. 不破坏 V1.5 连续章节生成
3. Mock 模式支持 V2.5 全流程
4. 有种子数据初始化脚本
5. 核心 API 有测试
6. README 更新
```



---

# 02-V2.5知识库与经验系统数据模型.md

# V2.5 知识库与经验系统数据模型

## 1. 设计原则

V2.5 不替代 V2.0 的时间态系统，而是在 V2.0 的基础上增加“知识经验层”。

V2.0 负责：当前故事状态、历史事件、章节版本、状态快照、上下文记忆。

V2.5 负责：题材知识、写作模板、风格约束、经验规则、生成评估、张力曲线。

---

## 2. 新增模型总览

```text
KnowledgeEntry
GenreRule
WritingTemplate
StyleCorpus
ExperienceRule
ExperienceEvaluation
TensionCurvePoint
RetrievalLog
TemplateUsageLog
```

---

## 3. KnowledgeEntry 通用知识条目

```prisma
model KnowledgeEntry {
  id          String   @id @default(cuid())
  projectId   String?
  scope       String   @default("system")
  category    String
  title       String
  content     String   @db.Text
  tags        Json?
  priority    Int      @default(3)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project     NovelProject? @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([scope, category])
  @@index([isActive])
}
```

scope：

```text
system：系统级，所有项目可用
genre：题材级
project：项目级
```

---

## 4. GenreRule 题材规则库

```prisma
model GenreRule {
  id          String   @id @default(cuid())
  genre       String
  ruleType    String
  title       String
  content     String   @db.Text
  examples    Json?
  priority    Int      @default(3)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([genre])
  @@index([ruleType])
  @@index([isActive])
}
```

ruleType：

```text
OPENING       开篇规则
RHYTHM        节奏规则
CONFLICT      冲突规则
POWER_SYSTEM  力量体系规则
CHARACTER     人物规则
COOL_POINT    爽点规则
HOOK          钩子规则
PLOT          情节规则
```

---

## 5. WritingTemplate 写作模板库

```prisma
model WritingTemplate {
  id            String   @id @default(cuid())
  name          String
  templateType  String
  genre         String?
  description   String   @db.Text
  structure     Json
  triggerTags   Json?
  avoidWhen     Json?
  examples      Json?
  priority      Int      @default(3)
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@index([templateType])
  @@index([genre])
  @@index([isActive])
}
```

structure 示例：

```json
{
  "steps": [
    "建立压迫：反派或环境压制主角",
    "制造误判：众人认为主角无法反击",
    "埋下信息差：主角掌握隐藏能力或资源",
    "冲突爆发：反派公开羞辱或逼迫",
    "主角反击：用超预期方式打破局面",
    "结果扩散：众人震惊，引出更高层冲突"
  ],
  "requiredElements": ["压迫", "误判", "信息差", "反击", "震惊"],
  "outputFocus": ["冲突升级", "爽点释放", "后续钩子"]
}
```

---

## 6. StyleCorpus 风格语料库

```prisma
model StyleCorpus {
  id          String   @id @default(cuid())
  projectId   String?
  styleName   String
  genre       String?
  contentType String
  sampleText  String   @db.Text
  styleNotes  String?  @db.Text
  tags        Json?
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project     NovelProject? @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([styleName])
  @@index([genre])
  @@index([isActive])
}
```

contentType：

```text
NARRATION     叙述
DIALOGUE      对话
BATTLE        战斗
EMOTION       情绪
DESCRIPTION   场景描写
HOOK          章节钩子
```

---

## 7. ExperienceRule 经验规则库

```prisma
model ExperienceRule {
  id            String   @id @default(cuid())
  ruleName      String
  ruleCategory  String
  applyStage    String
  genre         String?
  content       String   @db.Text
  checkPrompt   String?  @db.Text
  weight        Int      @default(3)
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@index([ruleCategory])
  @@index([applyStage])
  @@index([genre])
  @@index([isActive])
}
```

applyStage：BEFORE_GENERATION、AFTER_GENERATION、POLISH、OUTLINE。

ruleCategory：OPENING_ATTRACTION、COOL_POINT、CONFLICT、RHYTHM、CHARACTER、HOOK、FORESHADOWING、COMMERCIAL。

---

## 8. ExperienceEvaluation 经验评估结果

```prisma
model ExperienceEvaluation {
  id              String   @id @default(cuid())
  projectId       String
  chapterId       String
  chapterNo       Int
  overallScore    Int
  coolPointScore  Int?
  conflictScore   Int?
  rhythmScore     Int?
  hookScore       Int?
  characterScore  Int?
  commercialScore Int?
  problems        Json?
  suggestions     Json?
  matchedRules    Json?
  usedTemplates   Json?
  rawResponse     String?  @db.Text
  createdAt       DateTime @default(now())

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  chapter         NovelChapter @relation(fields: [chapterId], references: [id], onDelete: Cascade)

  @@index([projectId, chapterNo])
  @@index([overallScore])
}
```

---

## 9. TensionCurvePoint 张力曲线点

```prisma
model TensionCurvePoint {
  id              String   @id @default(cuid())
  projectId       String
  chapterId       String?
  chapterNo       Int
  conflictLevel   Int      @default(0)
  coolPointLevel  Int      @default(0)
  crisisLevel     Int      @default(0)
  emotionLevel    Int      @default(0)
  infoDensity     Int      @default(0)
  hookLevel       Int      @default(0)
  overallTension  Int      @default(0)
  analysis        String?  @db.Text
  suggestions     Json?
  createdAt       DateTime @default(now())

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  chapter         NovelChapter? @relation(fields: [chapterId], references: [id], onDelete: SetNull)

  @@unique([projectId, chapterNo])
  @@index([projectId, chapterNo])
}
```

---

## 10. RetrievalLog 检索日志

```prisma
model RetrievalLog {
  id            String   @id @default(cuid())
  projectId     String
  stage         String
  query         String   @db.Text
  resultSummary String?  @db.Text
  resultIds     Json?
  createdAt     DateTime @default(now())

  project       NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId, stage])
}
```

---

## 11. TemplateUsageLog 模板使用日志

```prisma
model TemplateUsageLog {
  id          String   @id @default(cuid())
  projectId   String
  chapterNo   Int?
  templateId  String
  stage       String
  effectNote  String?  @db.Text
  createdAt   DateTime @default(now())

  project     NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId, chapterNo])
  @@index([templateId])
}
```

---

## 12. 与 V2.0 的关系

V2.5 新增数据流：

```text
ContextBuilder 2.0
  + KnowledgeEntry
  + GenreRule
  + WritingTemplate
  + StyleCorpus
  + ExperienceRule
  + TensionCurvePoint
  ↓
ContextBuilder 2.5
  ↓
ChapterGenerator
  ↓
ReviewGenerator 2.5
  ↓
ExperienceEvaluation
  ↓
PolishGenerator 2.5
  ↓
TensionCurvePoint
```



---

# 03-V2.5后端服务与API设计.md

# V2.5 后端服务与 API 设计

## 1. 后端升级目标

V2.5 的后端目标是把 V2.0 的“记忆系统”升级为“知识经验驱动系统”。

新增服务：

```text
KnowledgeBaseService
GenreRuleService
WritingTemplateService
StyleCorpusService
ExperienceRuleService
RetrievalService
ExperienceEvaluationService
TensionCurveService
CreativeAnalysisService
SeedDataService
```

---

## 2. 服务设计

### 2.1 KnowledgeBaseService

```ts
export class KnowledgeBaseService {
  async create(input: CreateKnowledgeEntryInput): Promise<KnowledgeEntry>
  async update(id: string, input: UpdateKnowledgeEntryInput): Promise<KnowledgeEntry>
  async list(query: KnowledgeEntryQuery): Promise<KnowledgeEntry[]>
  async getById(id: string): Promise<KnowledgeEntry>
  async deactivate(id: string): Promise<void>
  async getForGeneration(input: {
    projectId: string
    genre: string
    category?: string
    tags?: string[]
    limit?: number
  }): Promise<KnowledgeEntry[]>
}
```

---

### 2.2 GenreRuleService

```ts
export class GenreRuleService {
  async listByGenre(genre: string, ruleType?: string): Promise<GenreRule[]>
  async getRulesForStage(input: {
    genre: string
    stage: "outline" | "chapter" | "review" | "polish"
  }): Promise<GenreRule[]>
  async seedDefaultRules(): Promise<void>
}
```

---

### 2.3 WritingTemplateService

```ts
export class WritingTemplateService {
  async list(query: WritingTemplateQuery): Promise<WritingTemplate[]>
  async getTemplatesForChapter(input: {
    projectId: string
    genre: string
    chapterNo: number
    outlineText: string
    activeConflicts?: any[]
    activeForeshadowing?: any[]
    limit?: number
  }): Promise<WritingTemplate[]>
  async logUsage(input: {
    projectId: string
    chapterNo?: number
    templateId: string
    stage: string
    effectNote?: string
  }): Promise<void>
}
```

模板匹配优先级：题材匹配、triggerTags 命中大纲、活跃冲突适配、活跃伏笔适配、priority 高。

---

### 2.4 StyleCorpusService

```ts
export class StyleCorpusService {
  async list(query: StyleCorpusQuery): Promise<StyleCorpus[]>
  async getStyleForProject(input: {
    projectId: string
    genre: string
    styleName?: string
    contentType?: string
    limit?: number
  }): Promise<StyleCorpus[]>
}
```

---

### 2.5 ExperienceRuleService

```ts
export class ExperienceRuleService {
  async getRulesForGeneration(input: {
    genre: string
    stage: "outline" | "chapter" | "review" | "polish"
    categories?: string[]
    limit?: number
  }): Promise<ExperienceRule[]>
  async seedDefaultRules(): Promise<void>
}
```

---

### 2.6 RetrievalService

V2.5 的统一检索服务。

```ts
export class RetrievalService {
  async retrieveForChapterGeneration(input: {
    projectId: string
    chapterNo: number
  }): Promise<RetrievalResult>

  async retrieveForReview(input: {
    projectId: string
    chapterNo: number
  }): Promise<RetrievalResult>

  async retrieveForPolish(input: {
    projectId: string
    chapterNo: number
  }): Promise<RetrievalResult>
}
```

```ts
export interface RetrievalResult {
  knowledgeEntries: KnowledgeEntry[]
  genreRules: GenreRule[]
  writingTemplates: WritingTemplate[]
  styleCorpus: StyleCorpus[]
  experienceRules: ExperienceRule[]
  recentTensionPoints: TensionCurvePoint[]
  retrievalMeta: {
    query: string
    matchedTags: string[]
    resultCount: number
  }
}
```

---

### 2.7 ExperienceEvaluationService

```ts
export class ExperienceEvaluationService {
  async evaluateChapter(input: {
    projectId: string
    chapterNo: number
  }): Promise<ExperienceEvaluation>

  async getByChapter(projectId: string, chapterNo: number): Promise<ExperienceEvaluation | null>
  async listByProject(projectId: string): Promise<ExperienceEvaluation[]>
}
```

评分维度：overallScore、coolPointScore、conflictScore、rhythmScore、hookScore、characterScore、commercialScore。

---

### 2.8 TensionCurveService

```ts
export class TensionCurveService {
  async createOrUpdatePoint(input: {
    projectId: string
    chapterNo: number
  }): Promise<TensionCurvePoint>

  async listByProject(projectId: string): Promise<TensionCurvePoint[]>

  async analyzeRecentTension(input: {
    projectId: string
    chapterNo: number
    windowSize?: number
  }): Promise<TensionAnalysis>
}
```

```ts
export interface TensionAnalysis {
  averageTension: number
  trend: "rising" | "falling" | "flat" | "volatile"
  problems: string[]
  suggestions: string[]
}
```

---

## 3. ContextBuilder 2.5

新增方法：

```ts
async buildChapterContextV25(input: {
  projectId: string
  chapterNo: number
  maxTokens?: number
}): Promise<ChapterContextV25>
```

在 V2.0 上下文基础上增加：KnowledgeEntry、GenreRule、WritingTemplate、StyleCorpus、ExperienceRule、TensionCurvePoint、TensionAnalysis、RetrievalMeta。

兼容策略：优先使用 buildChapterContextV25，失败回退到 buildChapterContextV2，再失败回退到 V1.5 context。

---

## 4. 现有流程改造

### 4.1 章节生成

```text
ContextBuilder 2.5
  ↓
ChapterGenerator 使用题材规则、模板、风格和经验约束
```

### 4.2 章节自检

```text
ReviewGenerator 2.5
  + 原一致性检查
  + 经验规则检查
  + 爽点评分
  + 冲突评分
  + 节奏评分
  + 钩子评分
  + 商业化评分
```

### 4.3 章节润色

```text
基于自检结果 + ExperienceEvaluation + WritingTemplate + StyleCorpus 润色
```

### 4.4 章节接受

在 V2.0 MemoryPipeline 后增加：

```text
TensionCurveService.createOrUpdatePoint
ExperienceEvaluation 可选刷新
TemplateUsageLog 写入
```

---

## 5. API 设计

### 5.1 知识库

```http
GET /api/knowledge
POST /api/knowledge
GET /api/knowledge/:id
PATCH /api/knowledge/:id
DELETE /api/knowledge/:id
```

### 5.2 题材规则

```http
GET /api/genre-rules
POST /api/genre-rules
PATCH /api/genre-rules/:id
POST /api/genre-rules/seed
```

### 5.3 写作模板

```http
GET /api/writing-templates
POST /api/writing-templates
PATCH /api/writing-templates/:id
POST /api/writing-templates/seed
```

### 5.4 风格语料

```http
GET /api/style-corpus
POST /api/style-corpus
PATCH /api/style-corpus/:id
```

### 5.5 经验规则

```http
GET /api/experience-rules
POST /api/experience-rules
PATCH /api/experience-rules/:id
POST /api/experience-rules/seed
```

### 5.6 章节经验评估

```http
POST /api/projects/:id/chapters/:chapterNo/experience-evaluate
GET /api/projects/:id/chapters/:chapterNo/experience-evaluation
GET /api/projects/:id/experience-evaluations
```

### 5.7 张力曲线

```http
GET /api/projects/:id/tension-curve
POST /api/projects/:id/chapters/:chapterNo/tension-curve
GET /api/projects/:id/tension-analysis
```

### 5.8 创作分析报告

```http
GET /api/projects/:id/creative-analysis
POST /api/projects/:id/creative-analysis/generate
```

---

## 6. 生成日志 stage

```text
RETRIEVAL_FOR_CHAPTER
CONTEXT_BUILDER_V25
EXPERIENCE_EVALUATE
TENSION_CURVE_CREATE
CREATIVE_ANALYSIS_GENERATE
TEMPLATE_USAGE
KNOWLEDGE_SEED
```



---

# 04-V2.5前端交互设计.md

# V2.5 前端交互设计

## 1. 前端升级目标

V2.0 前端已经可以查看长篇状态、事件、快照和版本。

V2.5 前端要新增“创作经验工作台”，让用户可以查看题材规则、写作模板、风格语料、章节经验评分、张力曲线和创作分析报告。

原则：默认创作流程不变，不要让普通用户在生成下一章之前选择复杂规则。

---

## 2. 导航结构建议

新增后台或项目详情 Tab：

```text
知识库
题材规则
写作模板
风格语料
经验规则
张力曲线
创作分析
```

普通用户主路径仍然是：继续生成下一章、查看章节、接受优化版、查看分析建议。

---

## 3. 知识库页面

路由：

```text
/apps/web/app/knowledge/page.tsx
```

或项目内：

```text
/projects/[id]/knowledge
```

展示字段：标题、范围 scope、分类 category、标签 tags、优先级 priority、是否启用、更新时间。

功能：新增知识、编辑知识、停用知识、按分类筛选、按标签筛选。

---

## 4. 写作模板页面

展示字段：模板名称、模板类型、适用题材、描述、触发标签、优先级、是否启用。

模板详情展示：结构步骤、必要元素、输出重点、示例、避免使用场景。

提供“初始化默认模板”按钮，调用：

```http
POST /api/writing-templates/seed
```

---

## 5. 题材规则页面

展示字段：题材、规则类型、规则标题、规则内容、优先级、是否启用。

筛选项：玄幻、仙侠、都市、悬疑、末世、科幻。

页面提示：题材规则会在大纲生成、章节生成、自检和润色时自动注入，不需要用户在创作时手动选择。

---

## 6. 风格语料页面

展示字段：风格名称、题材、内容类型、样本文本、风格说明、是否启用。

内容类型：叙述、对话、战斗、情绪、场景描写、章节钩子。

---

## 7. 经验规则页面

展示字段：规则名称、规则分类、应用阶段、适用题材、权重、是否启用。

应用阶段：生成前、生成后、润色、大纲。

---

## 8. 章节页升级

章节页已有原文、自检、润色、版本。

V2.5 增加：

```text
经验评分
张力评分
使用模板
改进建议
```

展示 ExperienceEvaluation：总分、爽点分、冲突分、节奏分、钩子分、人物分、商业化分、问题列表、建议列表、命中规则、使用模板。

操作按钮：执行经验评估、基于经验建议重新润色、查看本章张力点。

---

## 9. 张力曲线页面

项目详情新增 Tab：张力曲线。

API：

```http
GET /api/projects/:id/tension-curve
GET /api/projects/:id/tension-analysis
```

展示指标：overallTension、conflictLevel、coolPointLevel、crisisLevel、emotionLevel、infoDensity、hookLevel。

图表：先用简单折线图即可，横轴 chapterNo，纵轴 0-100。

分析区域展示：最近张力趋势、当前问题、后续建议、是否需要冲突升级、是否需要小高潮、是否需要降节奏。

---

## 10. 创作分析报告页面

项目详情新增 Tab：创作分析。

API：

```http
POST /api/projects/:id/creative-analysis/generate
GET /api/projects/:id/creative-analysis
```

报告内容：整体质量评分、爽点趋势、冲突趋势、节奏问题、钩子问题、人物成长问题、伏笔使用情况、商业化建议、下一阶段创作建议。

---

## 11. 项目详情页整合

V2.5 后项目详情页建议 Tab：

```text
基础信息
长篇状态
事件时间线
伏笔池
章节列表
张力曲线
创作分析
AI 日志
```

知识库、模板、规则可以放全局后台，不一定放项目详情。

---

## 12. 前端验收

```text
1. 可以查看知识库列表
2. 可以初始化默认题材规则
3. 可以查看写作模板
4. 可以查看经验规则
5. 章节页可以显示经验评分
6. 章节页可以显示使用模板
7. 项目详情页可以显示张力曲线
8. 项目详情页可以显示创作分析报告
9. 所有新增页面有 loading、error、empty 状态
```



---

# 05-V2.5检索增强与Prompt设计.md

# V2.5 检索增强与 Prompt 设计

## 1. ContextBuilder 2.5 目标

V2.0 的 ContextBuilder 解决“生成时记得住”。

V2.5 的 ContextBuilder 要解决“生成时更会写”。

新增注入内容：题材规则、知识条目、写作模板、风格语料、经验规则、近期张力曲线、节奏建议。

---

## 2. ContextBuilder 2.5 输出结构

```ts
export interface ChapterContextV25 extends ChapterContextV2 {
  knowledge: {
    entries: KnowledgeEntry[]
    genreRules: GenreRule[]
    writingTemplates: WritingTemplate[]
    styleCorpus: StyleCorpus[]
    experienceRules: ExperienceRule[]
  }

  tension: {
    recentPoints: TensionCurvePoint[]
    analysis?: TensionAnalysis
  }

  retrievalMeta: {
    builderVersion: "2.5"
    query: string
    matchedTags: string[]
    usedKnowledgeCount: number
    usedTemplateCount: number
    usedExperienceRuleCount: number
  }
}
```

---

## 3. 检索策略

检索输入：项目题材、项目风格、当前章节大纲、TemporalState、活跃冲突、活跃伏笔、最近事件、近期张力曲线、用户约束。

标签提取：

```text
打脸
升级
突破
拍卖会
秘境
战斗
反派压迫
救场
反转
伏笔回收
感情线
宗门
家族
势力
```

检索优先级：当前题材强相关 GenreRule、当前章节大纲命中的 WritingTemplate、生成前 ExperienceRule、项目风格匹配 StyleCorpus、当前题材 KnowledgeEntry、近期张力曲线分析建议。

---

## 4. 上下文预算

建议总预算：

```text
maxContextChars = 30000
```

分配：

```text
V2.0 长篇状态上下文：20000
题材规则：2500
写作模板：3000
风格语料：2000
经验规则：1500
张力建议：1000
```

不可裁剪：当前章节大纲、用户约束、TemporalState 核心摘要、当前题材最高优先级规则、命中模板的结构步骤。

---

## 5. 章节生成 Prompt 2.5

```text
你是长篇网文小说主创 Agent。你正在基于长篇状态、题材规则、写作模板、风格语料和经验规则生成当前章节。

你必须遵守：
1. 严格遵守当前章节大纲。
2. 严格遵守 TemporalState、人物状态、事件历史和伏笔状态。
3. 不得重复已发生的关键事件。
4. 根据题材规则强化该题材的核心爽点。
5. 优先参考命中的写作模板，但不要机械套模板。
6. 保持风格语料中的叙述节奏和语言风格。
7. 参考近期张力曲线，决定本章是升温、爆发、铺垫还是回落。
8. 每章必须有清晰冲突、情绪推进和结尾钩子。
9. 输出正文，不要输出解释。

【项目与创意】
{{projectInfo}}
{{selectedConcept}}

【长篇时间态】
{{temporalState}}

【当前章节大纲】
{{currentOutline}}

【最近章节摘要】
{{recentChapterSummaries}}

【重要事件】
{{importantEvents}}

【人物当前状态】
{{characterStates}}

【活跃伏笔】
{{activeForeshadowing}}

【题材规则】
{{genreRules}}

【命中写作模板】
{{writingTemplates}}

【风格语料】
{{styleCorpus}}

【经验规则】
{{experienceRules}}

【近期张力曲线与建议】
{{tensionAnalysis}}

【用户约束】
{{constraints}}

请生成第 {{chapterNo}} 章正文。
```

---

## 6. 经验评估 Prompt

```text
你是商业网文编辑和章节质量评估专家。请基于题材规则、经验规则和章节正文，对本章进行经验维度评分。

评分范围 0-100。

重点评估：
1. 爽点是否明确
2. 冲突是否足够
3. 节奏是否拖沓
4. 人物行为是否有吸引力
5. 结尾钩子是否有效
6. 是否符合当前题材读者预期
7. 是否具备商业网文连续阅读吸引力

【题材】
{{genre}}

【题材规则】
{{genreRules}}

【经验规则】
{{experienceRules}}

【写作模板】
{{writingTemplates}}

【章节大纲】
{{currentOutline}}

【章节正文】
{{chapterContent}}

请输出 JSON：
{
  "overallScore": 0,
  "coolPointScore": 0,
  "conflictScore": 0,
  "rhythmScore": 0,
  "hookScore": 0,
  "characterScore": 0,
  "commercialScore": 0,
  "problems": [
    {
      "type": "COOL_POINT|CONFLICT|RHYTHM|HOOK|CHARACTER|COMMERCIAL",
      "description": "",
      "severity": "low|medium|high",
      "suggestion": ""
    }
  ],
  "suggestions": [],
  "matchedRules": [],
  "usedTemplates": []
}
```

---

## 7. 润色 Prompt 2.5

```text
你是长篇网文修订编辑。请基于章节自检、经验评分、题材规则、写作模板和风格语料，对章节进行优化。

优化目标：
1. 保持原剧情结果不变。
2. 不破坏 TemporalState 和人物状态。
3. 强化冲突。
4. 增强爽点。
5. 压缩拖沓铺垫。
6. 强化结尾钩子。
7. 保持项目风格一致。
8. 不引入新的设定冲突。

【原章节正文】
{{chapterContent}}

【一致性自检结果】
{{chapterReview}}

【经验评分】
{{experienceEvaluation}}

【题材规则】
{{genreRules}}

【写作模板】
{{writingTemplates}}

【风格语料】
{{styleCorpus}}

【用户约束】
{{constraints}}

请输出优化后的章节正文。
```

---

## 8. 张力曲线生成 Prompt

```text
你是长篇小说节奏分析师。请根据章节正文、章节大纲和章节评估结果，为本章生成张力曲线点。

评分范围 0-100。

维度：
- conflictLevel：冲突强度
- coolPointLevel：爽点强度
- crisisLevel：危机程度
- emotionLevel：情绪波动
- infoDensity：信息密度
- hookLevel：结尾钩子强度
- overallTension：综合张力

【章节大纲】
{{currentOutline}}

【章节正文】
{{chapterContent}}

【经验评估】
{{experienceEvaluation}}

请输出 JSON：
{
  "conflictLevel": 0,
  "coolPointLevel": 0,
  "crisisLevel": 0,
  "emotionLevel": 0,
  "infoDensity": 0,
  "hookLevel": 0,
  "overallTension": 0,
  "analysis": "",
  "suggestions": []
}
```

---

## 9. 创作分析报告 Prompt

```text
你是长篇网文主编。请基于当前项目的章节经验评分、张力曲线、事件日志、伏笔状态和人物状态，生成创作分析报告。

报告内容：
1. 当前整体质量判断
2. 爽点趋势
3. 冲突趋势
4. 张力曲线问题
5. 人物成长节奏
6. 伏笔埋设和回收情况
7. 商业网文吸引力
8. 后续 3-5 章创作建议

【项目状态】
{{temporalState}}

【张力曲线】
{{tensionCurve}}

【经验评分】
{{experienceEvaluations}}

【事件日志】
{{eventLogs}}

【活跃伏笔】
{{foreshadowingItems}}

请输出结构化 Markdown。
```



---

# 06-V2.5迁移计划与测试验收.md

# V2.5 迁移计划与测试验收

## 1. 迁移目标

V2.5 是在 V2.0 基础上增加知识经验层，不应破坏 V2.0 时间态、事件、快照、版本系统。

迁移要求：

```text
旧项目可继续生成
新表为空时系统仍可运行
可通过 seed 脚本初始化默认规则和模板
ContextBuilder 2.5 失败时可回退到 V2.0
```

---

## 2. 数据库迁移

新增模型：

```text
KnowledgeEntry
GenreRule
WritingTemplate
StyleCorpus
ExperienceRule
ExperienceEvaluation
TensionCurvePoint
RetrievalLog
TemplateUsageLog
```

迁移命令：

```bash
npx prisma migrate dev --name add_knowledge_experience_v25
npx prisma generate
```

---

## 3. 种子数据脚本

脚本位置：

```text
apps/api/scripts/seed-v25-knowledge.ts
```

初始化内容：

```text
玄幻题材规则
仙侠题材规则
都市题材规则
悬疑题材规则
末世题材规则
通用黄金三章规则
通用章节钩子规则
通用爽点规则
打脸模板
升级突破模板
拍卖会模板
宗门大比模板
秘境探索模板
危机救场模板
反派压迫模板
战斗描写风格样本
对话风格样本
```

幂等要求：重复运行不会重复插入。

---

## 4. 开发阶段

### 4.1 阶段一：数据模型和种子数据

```text
1. 修改 Prisma schema
2. 生成迁移
3. 实现 seed-v25-knowledge.ts
4. 实现基础 CRUD Repository
```

### 4.2 阶段二：服务层

```text
1. KnowledgeBaseService
2. GenreRuleService
3. WritingTemplateService
4. StyleCorpusService
5. ExperienceRuleService
6. RetrievalService
7. ExperienceEvaluationService
8. TensionCurveService
9. CreativeAnalysisService
```

### 4.3 阶段三：生成链路改造

```text
1. ContextBuilder 2.5
2. ChapterGenerator 使用 V2.5 上下文
3. ReviewGenerator 增加经验评估
4. PolishGenerator 使用经验评分和模板
5. acceptChapter 后生成 TensionCurvePoint
```

### 4.4 阶段四：API 和前端

```text
1. 知识库 API
2. 题材规则 API
3. 写作模板 API
4. 风格语料 API
5. 经验规则 API
6. 经验评估 API
7. 张力曲线 API
8. 创作分析 API
9. 前端页面
```

### 4.5 阶段五：测试和文档

```text
1. Mock 数据
2. 单元测试
3. 集成测试
4. 手动验收
5. README 更新
```

---

## 5. 测试设计

### 5.1 单元测试

```text
GenreRuleService 能按题材返回规则
WritingTemplateService 能按标签匹配模板
RetrievalService 能返回规则、模板、风格、经验
ExperienceEvaluationService 能生成并保存评分
TensionCurveService 能生成曲线点
ContextBuilder 2.5 能包含知识经验上下文
```

### 5.2 集成测试

```text
创建项目
生成并接受前 5 章
执行 seed-v25-knowledge
生成第 6 章
验证 ContextBuilder 2.5 使用题材规则和模板
执行经验评估
执行润色
接受章节
验证张力曲线点生成
生成创作分析报告
```

### 5.3 回退测试

```text
没有知识库数据时，章节生成仍可运行
ContextBuilder 2.5 失败时回退到 V2.0
经验评估失败不阻塞章节接受
张力曲线生成失败不阻塞 MemoryPipeline
```

---

## 6. 手动验收清单

```text
1. 初始化默认知识规则成功
2. 可以查看题材规则
3. 可以查看写作模板
4. 可以查看经验规则
5. 生成章节日志显示使用 ContextBuilder 2.5
6. 章节页可以查看经验评分
7. 润色版参考经验建议改善内容
8. 接受章节后生成张力曲线点
9. 项目详情页可以查看张力曲线
10. 项目详情页可以生成创作分析报告
```

---

## 7. V2.5 发布标准

```text
1. 不破坏 V2.0 时间态能力
2. 不破坏 V1.5 连续生成
3. ContextBuilder 2.5 可用并可回退
4. 默认题材规则和模板可初始化
5. 经验评估可用
6. 张力曲线可用
7. 创作分析报告可用
8. Mock 模式可完整演示
9. 核心测试通过
```



---

# 07-Codex开发提示词.md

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
