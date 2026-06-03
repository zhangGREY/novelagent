import { promptService } from '../services/PromptService'

promptService.registerTemplate('outline', `你是商业网文大纲策划。请基于项目、创意、世界观、人物卡，生成前10章大纲。
项目：{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

人物卡：
{{characters}}

用户约束：{{constraints}}

要求：1.生成前10章 2.每章都要有冲突 3.每章结尾尽量有钩子 4.前3章必须完成开篇吸引、压迫、觉醒或关键转折 5.前10章必须形成明确爽点 6.不要平铺直叙 7.输出合法JSON 8.每章的mainEvent/conflict/hook等字段不超过50字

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