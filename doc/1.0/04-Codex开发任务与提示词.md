# Codex 开发任务与提示词

## 1. 总体开发提示词

```text
当前需要重新开发小说主创 Agent V2。旧项目只作为参考，不要继承旧的复杂人工填写流程。

产品目标：
开发一个“AI 为主、人工为辅”的小说创作系统。用户只需要选择题材、风格、篇幅，并可选输入一句灵感；AI 自动生成创意方案、世界观、人物设定、章节大纲、第一章正文、自检结果和润色版正文。

请按照文档实现：
1. 先完成 V0.0 基础骨架。
2. 再按 V0.1-V1.0 逐步实现 MVP 闭环。
3. 默认交互必须极简，不要复杂表单。
4. 所有 AI 关键产物必须结构化保存。
5. 所有模型调用必须通过 LLMClient。
6. 所有 AI 生成必须记录 ai_generation_log。
7. 每一步都要有项目状态流转。
8. 输出代码前先检查目录结构、数据模型和 API 是否符合设计文档。
```

---

# 2. V0.0 开发提示词

```text
请实现小说主创 Agent V2 的 V0.0 基础骨架。

要求：
1. 创建 monorepo 目录结构：
   - apps/web
   - apps/api
   - packages/shared
   - prisma
   - docs
2. 前端使用 Next.js + React + TypeScript。
3. 后端使用 Node.js + TypeScript + Fastify。
4. 数据库使用 Prisma + SQLite。
5. 实现 NovelProject、ProjectConstraint、AiGenerationLog 三张表。
6. 实现项目 CRUD API：
   - POST /api/projects
   - GET /api/projects
   - GET /api/projects/:id
   - PATCH /api/projects/:id
7. 实现约束 API：
   - POST /api/projects/:id/constraints
   - GET /api/projects/:id/constraints
8. 实现 AI 日志 API：
   - GET /api/projects/:id/logs
9. 实现 LLMClient，支持 mock provider。
10. 实现 PromptService。
11. 实现首页极简创作入口。
12. 实现项目详情页。
13. 不要实现旧项目复杂表单。
14. 代码要有清晰的 service、repository、routes 分层。
15. 所有接口要有基础参数校验和错误处理。
```

---

# 3. V0.1 创意方案生成提示词

```text
请在 V0.0 基础上实现 V0.1：创意方案生成。

要求：
1. 新增 NovelConcept 数据表。
2. 新增 ConceptRepository。
3. 新增 ConceptGenerator。
4. 新增 concept.routes.ts。
5. 实现 API：
   - POST /api/projects/:id/concepts/generate
   - GET /api/projects/:id/concepts
6. ConceptGenerator 读取项目 genre、style、lengthType、userSeedPrompt 和 active constraints。
7. 通过 PromptService 渲染创意生成 prompt。
8. 通过 LLMClient 调用模型。
9. 要求 AI 返回合法 JSON。
10. 解析后保存 3 个创意方案。
11. raw_response 和解析结果都要保存到 ai_generation_log。
12. 前端新增 /projects/:id/concepts 页面。
13. 页面展示 3 个方案卡片。
14. 项目状态按 INIT → CONCEPT_GENERATING → CONCEPT_GENERATED 流转。
15. 支持重新生成，重新生成时可以清空旧方案或标记旧方案废弃。
```

---

# 4. V0.2 创意选择与约束提示词

```text
请实现 V0.2：创意选择与约束系统基础版。

要求：
1. 实现 POST /api/projects/:id/concepts/:conceptId/select。
2. 校验 concept 属于 project。
3. 保存 selectedConceptId。
4. 项目状态更新为 CONCEPT_SELECTED。
5. 在创意方案页给每个方案增加“使用这个方案”按钮。
6. 增加常用约束快捷按钮：
   - 不要系统流
   - 主角更狠一点
   - 节奏更快
   - 减少感情线
   - 反派更有压迫感
7. 用户点击约束后写入 ProjectConstraint。
8. 项目详情页可以展示 active constraints。
```

---

# 5. V0.3 世界观生成提示词

```text
请实现 V0.3：世界观设定生成。

要求：
1. 新增 WorldSetting 数据表。
2. 新增 SettingRepository。
3. 新增 SettingGenerator。
4. 实现 API：
   - POST /api/projects/:id/settings/generate
   - GET /api/projects/:id/settings
5. SettingGenerator 读取：
   - 项目基础信息
   - selected concept
   - active constraints
6. AI 输出必须包含：
   - worldview
   - powerSystem
   - cultivationLevels
   - geography
   - factions
   - resources
   - rules
   - forbiddenRules
   - conflictSource
7. 保存结构化结果和 raw_response。
8. 项目状态按 CONCEPT_SELECTED → SETTING_GENERATING → SETTING_GENERATED 流转。
9. 前端设定与大纲页展示世界观设定。
```

---

# 6. V0.4 人物生成提示词

```text
请实现 V0.4：人物卡生成。

要求：
1. 新增 CharacterCard 数据表。
2. 新增 CharacterRepository。
3. 新增 CharacterGenerator。
4. 实现 API：
   - POST /api/projects/:id/characters/generate
   - GET /api/projects/:id/characters
5. CharacterGenerator 读取：
   - 项目基础信息
   - selected concept
   - world setting
   - active constraints
6. 至少生成：
   - 主角
   - 核心反派
   - 前期反派
   - 重要配角
   - 导师或引路人
   - 竞争对手
7. 每个人物包含：
   - name
   - role
   - identity
   - personality
   - goal
   - motivation
   - secret
   - ability
   - weakness
   - relationship
   - growthArc
   - firstAppearanceChapter
8. 保存结构化结果和 raw_response。
9. 项目状态按 SETTING_GENERATED → CHARACTER_GENERATING → CHARACTER_GENERATED 流转。
10. 前端展示人物卡。
```

---

# 7. V0.5 大纲生成提示词

```text
请实现 V0.5：前 30 章大纲生成。

要求：
1. 新增 NovelOutline 数据表。
2. 新增 OutlineRepository。
3. 新增 OutlineGenerator。
4. 实现 API：
   - POST /api/projects/:id/outlines/generate
   - GET /api/projects/:id/outlines
   - PATCH /api/projects/:id/outlines/:outlineId
5. OutlineGenerator 读取：
   - 项目基础信息
   - selected concept
   - world setting
   - character cards
   - active constraints
6. 默认生成前 30 章大纲。
7. 每章包含：
   - volumeNo
   - chapterNo
   - chapterTitle
   - chapterGoal
   - mainEvent
   - conflict
   - characterChange
   - foreshadowing
   - hook
   - expectedWordCount
8. 保存结构化结果和 raw_response。
9. 项目状态按 CHARACTER_GENERATED → OUTLINE_GENERATING → OUTLINE_GENERATED 流转。
10. 前端可展示和编辑单章大纲。
```

---

# 8. V0.6 第一章正文生成提示词

```text
请实现 V0.6：第一章正文生成。

要求：
1. 新增 NovelChapter 数据表。
2. 新增 ChapterRepository。
3. 新增 ChapterGenerator。
4. 实现 API：
   - POST /api/projects/:id/chapters/generate
   - GET /api/projects/:id/chapters
   - GET /api/projects/:id/chapters/:chapterNo
   - PATCH /api/projects/:id/chapters/:chapterNo
5. ChapterGenerator 读取：
   - 项目基础信息
   - selected concept
   - world setting
   - character cards
   - 当前章节 outline
   - active constraints
6. 默认先生成第 1 章。
7. 输出包含：
   - chapterNo
   - title
   - content
   - wordCount
8. 保存正文和 raw_response。
9. 项目状态按 OUTLINE_GENERATED → CHAPTER_GENERATING → CHAPTER_GENERATED 流转。
10. 前端章节页展示正文。
```

---

# 9. V0.7 自检提示词

```text
请实现 V0.7：章节自检。

要求：
1. 新增 ChapterReview 数据表。
2. 新增 ReviewRepository。
3. 新增 ReviewGenerator。
4. 实现 API：
   - POST /api/projects/:id/chapters/:chapterNo/review
5. ReviewGenerator 读取：
   - 章节正文
   - 当前章节大纲
   - world setting
   - character cards
   - active constraints
6. 自检维度：
   - characterConsistency
   - worldConsistency
   - plotLogic
   - rhythm
   - conflictStrength
   - sellingPointScore
   - foreshadowing
   - endingHook
7. 输出 overallScore、problems、suggestions、rewriteFocus。
8. 保存自检结果和 raw_response。
9. 项目状态按 CHAPTER_GENERATED → CHAPTER_REVIEWING → CHAPTER_REVIEWED 流转。
10. 前端章节页展示评分和建议。
```

---

# 10. V0.8 润色提示词

```text
请实现 V0.8：章节润色优化。

要求：
1. 新增 PolishGenerator。
2. 实现 API：
   - POST /api/projects/:id/chapters/:chapterNo/polish
3. PolishGenerator 读取：
   - 原章节正文
   - chapter review
   - rewriteFocus
   - world setting
   - character cards
   - active constraints
4. 输出：
   - polishedContent
   - improvements
   - wordCount
5. 写入 NovelChapter.polishedContent。
6. 支持用户接受优化版：
   - finalContent = polishedContent
   - status = FINAL
7. 项目状态按 CHAPTER_REVIEWED → CHAPTER_POLISHING → CHAPTER_POLISHED 流转。
8. 前端展示原文、自检建议、优化版正文。
```

---

# 11. V0.9 联调提示词

```text
请实现 V0.9：MVP 全流程联调。

要求：
1. 实现 NovelOrchestrator。
2. 将创意、选择、设定、人物、大纲、章节、自检、润色串联起来。
3. 每一步执行前校验当前项目状态。
4. 每一步失败时：
   - 写入 ai_generation_log
   - 项目状态设为 FAILED
   - 返回明确错误信息
5. 支持用户在失败后重试当前步骤。
6. 前端页面之间跳转顺畅。
7. 刷新页面后数据不丢失。
8. 不做一键全自动生成，先保留分步按钮，方便调试。
```

---

# 12. V1.0 发布整理提示词

```text
请完成 V1.0 MVP 发布整理。

要求：
1. 检查所有页面：
   - 首页
   - 创意方案页
   - 设定与大纲页
   - 章节页
   - 项目详情页
2. 检查所有 API 参数校验。
3. 检查所有生成器都通过 LLMClient 调用。
4. 检查所有 AI 生成都记录 ai_generation_log。
5. 检查所有关键结果都保存数据库。
6. 增加 loading、错误提示、重试按钮。
7. 增加 README 启动说明。
8. 增加基础测试用例。
9. 使用以下 3 个样例项目验收：
   - 玄幻 / 热血爽文 / 长篇 / 废柴少年觉醒上古龙魂
   - 都市 / 轻松爽文 / 中篇 / 外卖员获得读取谎言能力
   - 末世 / 黑暗成长 / 长篇 / 普通人获得预知梦
10. 确保默认界面没有复杂人工表单。
```

---

# 13. AI 生成 Prompt 模板

## 13.1 创意生成 Prompt

```text
你是资深网文主创策划，擅长根据极少输入构思商业化小说方案。

用户输入：
- 题材：{{genre}}
- 风格：{{style}}
- 篇幅：{{lengthType}}
- 灵感：{{userSeedPrompt}}
- 用户约束：{{constraints}}

请生成 3 个差异明显的小说创意方案。

要求：
1. 每个方案必须有强卖点。
2. 每个方案必须适合所选题材和风格。
3. 每个方案要具备可扩展成长篇小说的潜力。
4. 不要要求用户继续补充设定。
5. 不要生成过于平淡的设定。
6. 输出必须是合法 JSON，不要输出 Markdown。

JSON 格式：
{
  "concepts": [
    {
      "title": "书名",
      "logline": "一句话卖点",
      "summary": "故事简介",
      "sellingPoint": "核心卖点",
      "protagonist": {
        "name": "主角姓名",
        "identity": "主角身份",
        "coreTrait": "核心性格"
      },
      "coreHook": "核心钩子",
      "goldenFinger": "金手指或核心能力",
      "worldHighlight": "世界观亮点",
      "mainConflict": "主线冲突",
      "rhythm": "前 30 章节奏设计",
      "recommendedReason": "推荐理由"
    }
  ]
}
```

## 13.2 世界观生成 Prompt

```text
你是小说世界观架构师。请基于已选创意方案，自动生成完整世界观设定。

项目：
- 题材：{{genre}}
- 风格：{{style}}
- 篇幅：{{lengthType}}

已选创意：
{{selectedConcept}}

用户约束：
{{constraints}}

请输出合法 JSON：

{
  "worldview": "世界观概述",
  "powerSystem": "力量体系说明",
  "cultivationLevels": [
    {"name": "等级名称", "description": "说明"}
  ],
  "geography": [
    {"name": "区域名称", "description": "说明", "storyRole": "剧情作用"}
  ],
  "factions": [
    {"name": "势力名称", "type": "类型", "role": "剧情作用", "conflictWith": "冲突对象"}
  ],
  "resources": [
    {"name": "资源名称", "effect": "作用", "rarity": "稀有度"}
  ],
  "rules": ["世界运行规则"],
  "forbiddenRules": ["禁忌规则"],
  "conflictSource": "核心冲突来源"
}
```

## 13.3 人物生成 Prompt

```text
你是小说人物设定师。请基于项目、已选创意和世界观，生成人物卡。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

用户约束：
{{constraints}}

至少生成：
1. 主角
2. 核心反派
3. 前期反派
4. 重要配角
5. 导师或引路人
6. 竞争对手

输出合法 JSON：

{
  "characters": [
    {
      "name": "姓名",
      "role": "protagonist / antagonist / supporting / mentor / rival",
      "identity": "身份",
      "personality": "性格",
      "goal": "目标",
      "motivation": "动机",
      "secret": "秘密",
      "ability": "能力",
      "weakness": "弱点",
      "relationship": [
        {"target": "人物名", "type": "关系类型", "description": "关系说明"}
      ],
      "growthArc": "成长线",
      "firstAppearanceChapter": 1
    }
  ]
}
```

## 13.4 大纲生成 Prompt

```text
你是商业网文大纲策划。请基于项目、创意、世界观、人物卡，生成前 30 章大纲。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：
{{constraints}}

要求：
1. 生成前 30 章。
2. 每章都要有冲突。
3. 每章结尾尽量有钩子。
4. 前 3 章必须完成开篇吸引、压迫、觉醒或关键转折。
5. 前 10 章必须形成明确爽点。
6. 不要平铺直叙。
7. 输出合法 JSON。

{
  "outlines": [
    {
      "volumeNo": 1,
      "chapterNo": 1,
      "chapterTitle": "章节标题",
      "chapterGoal": "章节目标",
      "mainEvent": "主要事件",
      "conflict": "核心冲突",
      "characterChange": "人物变化",
      "foreshadowing": "伏笔",
      "hook": "结尾钩子",
      "expectedWordCount": 2500
    }
  ]
}
```

## 13.5 章节生成 Prompt

```text
你是成熟网文作者。请根据以下上下文生成当前章节正文。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观摘要：
{{worldSettingSummary}}

人物卡摘要：
{{characterSummary}}

当前章节大纲：
{{currentOutline}}

用户约束：
{{constraints}}

写作要求：
1. 按当前章节目标推进剧情。
2. 不要违背世界观和人物设定。
3. 冲突要清晰。
4. 节奏要符合商业网文。
5. 结尾要有钩子。
6. 不要输出解释，只输出合法 JSON。

{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "content": "章节正文",
  "wordCount": 2500
}
```

## 13.6 自检 Prompt

```text
你是小说审稿编辑。请对当前章节进行自检。

章节正文：
{{chapterContent}}

当前章节大纲：
{{currentOutline}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：
{{constraints}}

请从以下维度评分并指出问题：
1. 人设一致性
2. 世界观一致性
3. 剧情逻辑
4. 节奏
5. 冲突强度
6. 爽点密度
7. 伏笔
8. 结尾钩子

输出合法 JSON：

{
  "overallScore": 80,
  "checks": {
    "characterConsistency": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "worldConsistency": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "plotLogic": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "rhythm": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "conflictStrength": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "sellingPointScore": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "foreshadowing": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    },
    "endingHook": {
      "score": 80,
      "problem": "问题",
      "suggestion": "建议"
    }
  },
  "problems": ["主要问题"],
  "suggestions": ["修改建议"],
  "rewriteFocus": ["润色重点"]
}
```

## 13.7 润色 Prompt

```text
你是小说修订编辑。请根据自检结果，优化当前章节正文。

原章节正文：
{{chapterContent}}

自检结果：
{{reviewResult}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：
{{constraints}}

要求：
1. 保留原章节核心剧情。
2. 修复自检指出的问题。
3. 强化冲突和节奏。
4. 强化人物动机。
5. 强化结尾钩子。
6. 不要违背设定。
7. 输出合法 JSON。

{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "polishedContent": "优化后的正文",
  "improvements": ["优化点"],
  "wordCount": 2700
}
```
