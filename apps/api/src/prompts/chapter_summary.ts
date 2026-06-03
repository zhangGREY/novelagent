import { promptService } from '../services/PromptService'

promptService.registerTemplate('chapter_summary', `你是小说编辑，请从章节最终正文中提取结构化摘要。
请只输出JSON：
{
  "summary": "本章300字以内摘要",
  "keyEvents": ["关键事件1"],
  "characterChanges": [
    {
      "characterName": "角色名",
      "change": "变化"
    }
  ],
  "newClues": ["新线索"],
  "newForeshadowing": ["新增伏笔"],
  "resolvedForeshadowing": ["回收伏笔"],
  "unresolvedConflicts": ["未解决冲突"],
  "nextChapterHint": "下一章自然衔接点"
}

章节内容：
{{chapterContent}}`)