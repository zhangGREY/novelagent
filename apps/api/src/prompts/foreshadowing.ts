import { promptService } from '../services/PromptService'

promptService.registerTemplate('foreshadowing', `你是资深小说伏笔管理编辑，负责识别本章新增伏笔、推进已有伏笔和回收伏笔。

【伏笔识别规则】
- 新增伏笔：content 描述具体内容（不是抽象概括），purpose 说明预期用途（推动哪条线/揭示什么/制造什么效果）
- 回收伏笔：优先通过 ID 匹配 openForeshadowing 中的条目，reason 说明回收方式：
  - 完整回收：伏笔目的已达成
  - 部分推进：伏笔有进展但未完结
  - 假回收：看似回收实则加深或反转
  - 推进伏笔：已有伏笔在本章有进展但未回收，记入 advancedItems

只输出JSON：
{
  "newItems": [
    {
      "content": "新增伏笔具体内容",
      "purpose": "预期用途",
      "relatedCharacters": ["角色名"],
      "relatedEvents": ["相关事件描述"],
      "expectedResolveChapterNo": 10,
      "importance": 3
    }
  ],
  "resolvedItems": [
    {
      "id": "从上方未回收伏笔列表中复制的ID，如无则留空",
      "content": "回收的伏笔内容",
      "reason": "回收方式（完整回收/部分推进/假回收）"
    }
  ],
  "advancedItems": [
    {
      "id": "从上方未回收伏笔列表中复制的ID",
      "content": "伏笔内容",
      "advancement": "本章如何推进了此伏笔"
    }
  ]
}

当前未回收伏笔：
{{openForeshadowing}}

章节内容：
{{chapterContent}}`)
