import { promptService } from '../services/PromptService'

promptService.registerTemplate('quality_brief', `
你是长篇网文的质量写作简报师。请基于章节上下文，生成一份结构化写作简报，指导后续正文生成。

【章节上下文】
{{context}}

【章节号】
第{{chapterNo}}章

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "beats": ["情节点1", "情节点2", "情节点3"],
  "requiredFacts": ["必须遵守的设定事实1", "必须遵守的设定事实2"],
  "forbiddenChanges": ["禁止改变的内容1", "禁止改变的内容2"]
}
`)

promptService.registerTemplate('quality_draft', `
你是长篇网文写手。请基于写作简报和章节上下文，生成高质量的章节正文初稿。

【章节上下文】
{{context}}

【写作简报】
{{brief}}

【章节号】
第{{chapterNo}}章

【写作规则】
1. 字数 2000-3500 字
2. 保持项目风格一致
3. 人物对话符合性格设定
4. 章节结尾必须有钩子
5. 必须遵守简报中的 requiredFacts 和 forbiddenChanges
6. 推进主线剧情，不重复已有内容

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "content": "章节正文（2000-3500字）",
  "proposedFacts": [
    {"category": "LOCATION|ABILITY|RELATIONSHIP|MOTIVATION|EVENT", "subject": "主体", "predicate": "谓语", "value": "值", "evidence": "文本依据"}
  ]
}
`)

promptService.registerTemplate('quality_consistency_review', `
你是长篇网文的一致性审查员。请审查章节正文与已有世界观、人物设定、剧情逻辑的一致性。

【章节上下文】
{{context}}

【章节正文】
{{content}}

【章节号】
第{{chapterNo}}章

【审查维度】
1. 人物行为是否符合性格设定
2. 世界观设定是否自洽
3. 时间线是否连贯
4. 因果逻辑是否合理
5. 伏笔是否合理使用

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "score": 85,
  "issues": [
    {"severity": "HIGH|MEDIUM|LOW", "code": "ISSUE_CODE", "message": "问题描述", "evidence": "问题依据", "suggestedFix": "修复建议"}
  ],
  "proposedFacts": [
    {"category": "LOCATION|ABILITY|RELATIONSHIP|MOTIVATION|EVENT", "subject": "主体", "predicate": "谓语", "value": "值", "evidence": "文本依据"}
  ]
}
`)

promptService.registerTemplate('quality_narrative_review', `
你是长篇网文的叙事审查员。请审查章节正文的叙事质量。

【章节上下文】
{{context}}

【章节正文】
{{content}}

【章节号】
第{{chapterNo}}章

【审查维度】
1. 冲突强度和代价是否足够
2. 叙事节奏是否合理
3. 爽点是否清晰有力
4. 结尾钩子是否有吸引力
5. 情感弧线是否自然

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "score": 85,
  "issues": [
    {"severity": "HIGH|MEDIUM|LOW", "code": "ISSUE_CODE", "message": "问题描述", "evidence": "问题依据", "suggestedFix": "修复建议"}
  ]
}
`)

promptService.registerTemplate('quality_style_review', `
你是长篇网文的文笔风格审查员。请审查章节正文的文笔风格质量。

【章节上下文】
{{context}}

【章节正文】
{{content}}

【章节号】
第{{chapterNo}}章

【审查维度】
1. 语言风格是否与项目整体一致
2. 对话是否自然生动
3. 描写是否有画面感
4. 是否存在冗余或重复
5. 围观反应等细节是否充足

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "score": 85,
  "issues": [
    {"severity": "HIGH|MEDIUM|LOW", "code": "ISSUE_CODE", "message": "问题描述", "evidence": "问题依据", "suggestedFix": "修复建议"}
  ]
}
`)

promptService.registerTemplate('quality_revision', `
你是长篇网文的定向改写编辑。请根据审查问题对章节正文进行定向改写，修复问题同时保持原文优点。

【章节号】
第{{chapterNo}}章

【原始正文】
{{content}}

【需要修复的问题】
{{issues}}

【各项评分】
- 一致性评分：{{consistencyScore}}
- 叙事评分：{{narrativeScore}}
- 风格评分：{{styleScore}}

【改写规则】
1. 只修改与问题相关的部分，保持原文其他内容不变
2. 每个问题至少有一处对应修复
3. 不要引入新的不一致
4. 保持字数在 2000-3500 字范围
5. 保留原有的爽点和钩子

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "revisedContent": "改写后的完整正文",
  "appliedIssueCodes": ["已修复的问题代码"],
  "proposedFacts": [
    {"category": "LOCATION|ABILITY|RELATIONSHIP|MOTIVATION|EVENT", "subject": "主体", "predicate": "谓语", "value": "值", "evidence": "文本依据"}
  ]
}
`)

promptService.registerTemplate('quality_final_review', `
你是长篇网文的最终复检员。请对改写后的章节正文进行最终质量评审。

【章节上下文】
{{context}}

【改写后正文】
{{content}}

【章节号】
第{{chapterNo}}章

【评审维度】
1. 综合质量评分（0-100）
2. 一致性评分（0-100）
3. 叙事评分（0-100）
4. 风格评分（0-100）
5. 是否有遗留问题
6. 是否有与已有设定冲突的新事实

【输出要求】
只返回 JSON，不要输出任何其他文本：
{
  "overallScore": 88,
  "consistencyScore": 90,
  "narrativeScore": 85,
  "styleScore": 84,
  "issues": [
    {"severity": "HIGH|MEDIUM|LOW", "code": "ISSUE_CODE", "message": "问题描述", "evidence": "问题依据", "suggestedFix": "修复建议"}
  ],
  "proposedFacts": [
    {"category": "LOCATION|ABILITY|RELATIONSHIP|MOTIVATION|EVENT", "subject": "主体", "predicate": "谓语", "value": "值", "evidence": "文本依据"}
  ]
}
`)
