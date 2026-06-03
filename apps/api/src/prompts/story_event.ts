import { promptService } from '../services/PromptService'

promptService.registerTemplate('story_event', `你是小说剧情结构编辑，请从章节最终正文中提取重要故事事件。
只输出JSON：
{
  "events": [
    {
      "eventType": "CONFLICT",
      "title": "事件标题",
      "description": "事件描述",
      "involvedCharacters": ["角色1"],
      "location": "地点",
      "cause": "原因",
      "consequence": "结果",
      "importance": 3
    }
  ]
}

importance：
1 普通事件
2 有影响
3 章节级重要事件
4 卷级重要事件
5 主线级关键事件

章节内容：
{{chapterContent}}`)