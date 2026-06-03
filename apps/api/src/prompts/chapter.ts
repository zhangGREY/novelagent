import { promptService } from '../services/PromptService'

promptService.registerTemplate('chapter', `你是成熟网文作者。请根据以下上下文生成当前章节正文。

项目：{{project}}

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

写作要求：1.按当前章节目标推进剧情。2.不要违背世界观和人物设定。3.冲突要清晰。4.节奏要符合商业网文。5.结尾要有钩子。6.不要输出解释，只输出合法JSON。

{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "content": "章节正文",
  "wordCount": 2500
}`)