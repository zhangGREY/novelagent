import { promptService } from '../services/PromptService'

promptService.registerTemplate('outline_extend', `你是长篇网文大纲续写策划。请基于已有项目资料、最近章节记忆和现有大纲，继续生成后续 {{count}} 章大纲。

项目：
{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

现有大纲最后几章：
{{recentOutlines}}

最近章节摘要：
{{recentSummaries}}

开放伏笔：
{{openForeshadowing}}

请从第 {{startChapterNo}} 章开始，连续生成 {{count}} 章。

要求：
1. chapterNo 必须从 {{startChapterNo}} 开始连续递增。
2. 每章必须包含 mainEvent、conflict、foreshadowing、hook。
3. 冲突要逐步升级，不要平铺直叙。
4. 伏笔要兼顾新埋设和旧伏笔回收安排。
5. 钩子要服务下一章生成。
6. 输出合法 JSON，不要输出 Markdown。

{
  "outlines": [
    {
      "volumeNo": 1,
      "chapterNo": {{startChapterNo}},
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
}`)
