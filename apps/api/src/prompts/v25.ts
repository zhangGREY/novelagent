import { promptService } from '../services/PromptService'

promptService.registerTemplate('experience_evaluate', `
你是网文商业化编辑，请基于章节正文、题材规则、写作模板和经验规则输出经验评分。

【章节】
第{{chapterNo}}章
{{chapterContent}}

【经验规则】
{{experienceRules}}

【题材规则】
{{genreRules}}

【命中模板】
{{writingTemplates}}

请只返回 JSON：
{
  "overallScore": 0-100,
  "coolPointScore": 0-100,
  "conflictScore": 0-100,
  "rhythmScore": 0-100,
  "hookScore": 0-100,
  "characterScore": 0-100,
  "commercialScore": 0-100,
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
