import { promptService } from '../services/PromptService'

promptService.registerTemplate('chapter_summary', `你是资深小说编辑，擅长从章节正文中提取结构化摘要，为后续章节生成提供精准上下文。

【摘要提取规则】
- summary：谁+做了什么+结果+悬念，300字以内，包含关键因果链
- keyEvents：只取改变剧情走向的事件，每个必须含因果（因为XX，所以YY），不超过5条
- characterChanges：只记实质变化（能力/关系/认知/位置），不记情绪波动
- newClues：标注线索类型（设定线索/角色线索/剧情线索/道具线索）
- newForeshadowing：标注埋设方式（对话暗示/环境描写/人物行为/道具出现）和预估回收章数
- resolvedForeshadowing：标注回收方式（完整回收/部分推进/假回收——看似回收实则加深）
- unresolvedConflicts：标注冲突级别（人际/势力/内心/生存）
- nextChapterHint：提供具体衔接点（谁在做什么、什么威胁迫近、什么悬念待解），不是抽象概括

请只输出JSON：
{
  "summary": "本章300字以内摘要",
  "keyEvents": ["关键事件1（因果）"],
  "characterChanges": [{"characterName":"角色名","change":"变化"}],
  "newClues": ["新线索（类型标注）"],
  "newForeshadowing": ["新增伏笔（埋设方式+预估回收章数）"],
  "resolvedForeshadowing": ["回收伏笔（回收方式）"],
  "unresolvedConflicts": ["未解决冲突（级别标注）"],
  "nextChapterHint": "下一章具体衔接点",
  "chapterPhase": "开篇/铺垫/升级/高潮/转折/收束",
  "emotionalArc": "情绪走向（如：压抑→爆发→释然）"
}

章节内容：
{{chapterContent}}`)
