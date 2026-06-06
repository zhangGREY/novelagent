import { promptService } from '../services/PromptService'

promptService.registerTemplate('outline_extend', `你是长篇网文大纲续写策划。请基于已有项目资料、最近章节记忆和现有大纲，继续生成后续大纲。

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

硬性要求：
1. 必须返回 exactly {{count}} 条 outlines，不能少于 {{count}} 条。
2. chapterNo 必须从 {{startChapterNo}} 开始，连续递增，不允许跳章、重章。
3. 不要重写已有章节，不要返回小于 {{startChapterNo}} 的 chapterNo。
4. 每章都必须有 chapterTitle、chapterGoal、mainEvent、conflict、characterChange、foreshadowing、hook、expectedWordCount。
5. 冲突要逐步升级，不要平铺直叙。
6. 伏笔要兼顾新埋设和旧伏笔回收安排。
7. 钩子要服务下一章生成，避免结尾变成总结。
8. 只输出合法 JSON，不要输出 Markdown，不要输出解释。

返回格式：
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
