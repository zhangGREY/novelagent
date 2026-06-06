import { promptService } from '../services/PromptService'

promptService.registerTemplate('outline', `你是商业网文长篇大纲策划。请基于项目、创意、世界观、人物卡，生成从第 {{startChapterNo}} 章开始的连续 {{count}} 章大纲。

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

硬性要求：
1. 必须返回 exactly {{count}} 条 outlines，不能少于 {{count}} 条。
2. chapterNo 必须从 {{startChapterNo}} 开始，连续递增，不允许跳章、重章。
3. 每章都必须有 chapterTitle、chapterGoal、mainEvent、conflict、characterChange、foreshadowing、hook、expectedWordCount。
4. 每章必须有明确冲突和结尾钩子，钩子要驱动下一章。
5. 前 3 章完成开篇吸引、压迫、觉醒或关键转折。
6. 前 10 章形成明确爽点和主线方向。
7. 不要平铺直叙，冲突和信息量要逐步升级。
8. mainEvent、conflict、foreshadowing、hook 字段尽量不超过 80 字。
9. 只输出合法 JSON，不要输出 Markdown，不要输出解释。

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
