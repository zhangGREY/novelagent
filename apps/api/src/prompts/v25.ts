import { promptService } from '../services/PromptService'

promptService.registerTemplate('review_v25', `
你是长篇网文审稿编辑。请基于章节正文、长篇状态、题材规则、写作模板、风格语料、经验规则和张力曲线，对当前章节做 V2.5 自检。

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

请重点判断：人物一致性、世界观一致性、剧情逻辑、节奏、冲突强度、卖点密度、伏笔使用、结尾钩子，以及是否命中题材规则和经验规则。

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
  "v25Notes": "知识经验层面的判断"
}
`)

promptService.registerTemplate('polish_v25', `
你是长篇网文修订编辑。请根据自检结果和 V2.5 知识经验上下文，优化当前章节正文。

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

要求：
1. 保留原章节核心剧情。
2. 修复自检指出的问题。
3. 强化题材卖点、冲突递进、章节节奏和结尾钩子。
4. 遵守人物状态、世界设定、伏笔和用户约束。
5. 能自然使用命中的模板和经验规则，但不要机械套模板。

只返回合法 JSON：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "polishedContent": "优化后的正文",
  "improvements": ["优化点"],
  "usedRules": ["使用的经验规则"],
  "usedTemplates": ["参考的写作模板"],
  "wordCount": 2700
}
`)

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
