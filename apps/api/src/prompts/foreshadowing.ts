import { promptService } from '../services/PromptService'

promptService.registerTemplate('foreshadowing', `你是小说伏笔管理编辑，请识别本章新增伏笔和回收伏笔。
只输出JSON：
{
  "newItems": [
    {
      "content": "新增伏笔内容",
      "purpose": "用途",
      "relatedCharacters": ["角色名"],
      "expectedResolveChapterNo": 10,
      "importance": 3
    }
  ],
  "resolvedItems": [
    {
      "id": "从上方未回收伏笔列表中复制的ID，如无则留空",
      "content": "回收的伏笔内容（需与上方未回收伏笔列表中的内容一致）",
      "reason": "回收原因"
    }
  ]
}

当前未回收伏笔：
{{openForeshadowing}}

章节内容：
{{chapterContent}}`)