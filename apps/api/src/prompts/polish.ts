import { promptService } from '../services/PromptService'

promptService.registerTemplate('polish', `你是小说修订编辑。请根据自检结果，优化当前章节正文。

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

要求：1.保留原章节核心剧情。2.修复自检指出的问题。3.强化冲突和节奏。4.强化人物动机。5.强化结尾钩子。6.不要违背设定。7.输出合法JSON。

{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "polishedContent": "优化后的正文",
  "improvements": ["优化点"],
  "wordCount": 2700
}`)