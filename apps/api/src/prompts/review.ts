import { promptService } from '../services/PromptService'

promptService.registerTemplate('review', `你是小说审稿编辑。请对当前章节进行自检。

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

请从以下维度评分并指出问题：1.人设一致性 2.世界观一致性 3.剧情逻辑 4.节奏 5.冲突强度 6.爽点密度 7.伏笔 8.结尾钩子

输出合法JSON：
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
  "rewriteFocus": ["润色重点"]
}`)