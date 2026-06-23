import { promptService } from '../services/PromptService'

promptService.registerTemplate('review_v25', `你是资深长篇网文审稿编辑，擅长从读者体验、商业价值和题材规则符合度角度评审章节质量。

【章节正文】
{{chapterContent}}

【当前章节大纲】
{{currentOutline}}

【世界观】
{{worldSetting}}

【人物卡】
{{characters}}

【用户约束】
{{constraints}}

【V2.5 知识经验上下文】
{{knowledgeContext}}

---

【评分标准】
- 0-40：严重问题，必须修复（人设崩塌/设定矛盾/逻辑漏洞/无冲突/无钩子）
- 41-60：明显不足，建议修复（人物动机模糊/节奏拖沓/冲突抽象/爽点缺失）
- 61-75：基本达标，可优化（冲突可更具体/节奏可更紧凑/钩子可更强）
- 76-90：良好，小修即可（各维度均衡，个别细节可打磨）
- 91-100：优秀，可直接发布（冲突具体、节奏紧凑、爽点到位、钩子有力）

【各维度评价要点】
1. 人设一致性（15%）：人物行为是否符合性格和动机？对话风格是否一致？
2. 世界观一致性（10%）：力量体系是否自洽？禁忌规则是否遵守？
3. 剧情逻辑（20%）：因果是否合理？是否有机械降神？转折是否有铺垫？
4. 节奏（15%）：信息密度是否合适？是否有冗余描写？
5. 冲突强度（15%）：冲突是否有对手、代价、时限？是否具体可感？
6. 爽点密度（10%）：爽点是否与冲突挂钩？是否有读者获得感？
7. 伏笔（8%）：伏笔是否自然？是否有回收安排？
8. 结尾钩子（7%）：钩子是否让读者想继续？是紧迫感还是总结？

请重点判断：以上8个维度，以及是否命中题材规则和经验规则。

只返回合法 JSON：
{
  "overallScore": 80,
  "checks": {
    "characterConsistency": {"score":80,"problem":"问题","suggestion":"建议"},
    "worldConsistency": {"score":80,"problem":"问题","suggestion":"建议"},
    "plotLogic": {"score":80,"problem":"问题","suggestion":"建议"},
    "rhythm": {"score":80,"problem":"问题","suggestion":"建议"},
    "conflictStrength": {"score":80,"problem":"问题","suggestion":"建议"},
    "sellingPointScore": {"score":80,"problem":"问题","suggestion":"建议"},
    "foreshadowing": {"score":80,"problem":"问题","suggestion":"建议"},
    "endingHook": {"score":80,"problem":"问题","suggestion":"建议"}
  },
  "problems": ["主要问题"],
  "suggestions": ["修改建议"],
  "rewriteFocus": ["润色重点"],
  "matchedRules": ["命中的规则或模板"],
  "v25Notes": "知识经验层面的判断",
  "passThreshold": true,
  "qualityLevel": "优秀/良好/达标/待改进/不合格",
  "criticalIssues": ["score<50的维度问题"],
  "ruleCompliance": [{"rule":"规则名","hitLocation":"命中位置","impactAssessment":"影响评估"}]
}`)

promptService.registerTemplate('polish_v25', `你是资深长篇网文修订编辑，擅长在保留核心剧情的同时精准修复问题、强化冲突和节奏，并结合 V2.5 知识经验上下文优化。

【原章节正文】
{{chapterContent}}

【自检结果】
{{reviewResult}}

【世界观】
{{worldSetting}}

【人物卡】
{{characters}}

【用户约束】
{{constraints}}

【V2.5 知识经验上下文】
{{knowledgeContext}}

---

【修订策略】
1. 核心剧情必须保留——不改事件、不删场景，只修复表达和节奏
2. 问题修复分优先级：
   - score<50：必须修复
   - score 50-70：适度优化
   - score>70：微调打磨
3. 冲突强化——给对手增加具体行动，给主角增加代价，给冲突加时限
4. 人物动机——确保行为有内在逻辑
5. 结尾钩子——增加紧迫感，去掉总结式结尾
6. 节奏优化——删减冗余描写，冲突段落用短句加速
7. 伏笔植入——自然融入，有回收安排

【V2.5 修订策略】
- 命中的题材规则必须在修订中体现——不是机械遵守，而是自然融入
- 写作模板作为结构参考，不机械套用——取其精华去其形式
- 经验规则中得分低的维度重点优化

只返回合法 JSON：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "polishedContent": "优化后的正文",
  "improvements": ["优化点"],
  "usedRules": ["使用的经验规则"],
  "usedTemplates": ["参考的写作模板"],
  "fixSummary": [{"dimension":"维度","before":"修前问题","after":"修后效果"}],
  "remainingIssues": ["未能完全解决留待后续的问题"],
  "ruleApplicationLog": [{"rule":"规则名","action":"如何应用","effect":"效果"}],
  "wordCount": 2700
}`)

promptService.registerTemplate('experience_evaluate', `
你是网文商业化编辑，请基于章节正文、题材规则、写作模板和经验规则输出经验评分。

【章节】第 {{chapterNo}} 章
{{chapterContent}}

【经验规则】
{{experienceRules}}

【题材规则】
{{genreRules}}

【命中模板】
{{writingTemplates}}

请只返回 JSON：
{
  All score fields must be integers from 0 to 100. Do not use a 0-10 scale.
  "overallScore": 0,
  "coolPointScore": 0,
  "conflictScore": 0,
  "rhythmScore": 0,
  "hookScore": 0,
  "characterScore": 0,
  "commercialScore": 0,
  "problems": ["问题"],
  "suggestions": ["建议"],
  "matchedRules": ["命中的规则名"],
  "usedTemplates": ["命中的模板名"]
}
`)

promptService.registerTemplate('creative_analysis', `
你是长篇网文主编，请基于项目资料、经验评分和张力分析，输出创作分析报告。

【项目】
{{project}}

【经验评分】
{{evaluations}}

【张力分析】
{{tensionAnalysis}}

请只返回 JSON：
{
  "summary": "整体分析",
  "strengths": ["优势"],
  "risks": ["风险"],
  "nextChapterSuggestions": ["后续3-5章建议"],
  "tensionAdvice": "张力建议"
}
`)
