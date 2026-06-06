import { promptService } from '../services/PromptService'

promptService.registerTemplate('outline', `你是商业网文长篇大纲策划。请基于项目、创意、世界观、人物卡，生成前 30 章大纲。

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

要求：
1. 生成前 30 章，chapterNo 必须从 1 到 30 连续递增。
2. 每章都要有明确 mainEvent、conflict、foreshadowing、hook。
3. 每章结尾尽量有钩子，用于驱动下一章。
4. 前 3 章必须完成开篇吸引、压迫、觉醒或关键转折。
5. 前 10 章必须形成明确爽点和主线方向。
6. 不要平铺直叙，冲突和信息量要逐步升级。
7. 输出合法 JSON，不要输出 Markdown。
8. 每章的 mainEvent、conflict、foreshadowing、hook 字段尽量不超过 80 字。

{
  "outlines": [
    {
      "volumeNo": 1,
      "chapterNo": 1,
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
