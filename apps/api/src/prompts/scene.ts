import { promptService } from '../services/PromptService'

promptService.registerTemplate('scene_plan', `
你是长篇网文小说的场景规划师。请基于章节大纲、长篇状态、知识库、题材规则、写作模板、风格语料、经验规则和张力曲线，把当前章节拆分为 3-7 个场景。

【章节上下文】
{{chapterContext}}

只返回 JSON：
{
  "scenes": [
    {
      "sceneNo": 1,
      "sceneTitle": "场景标题",
      "sceneType": "SETUP | CONFLICT | ESCALATION | ACTION | REVEAL | COOL_POINT | TRANSITION | EMOTION | HOOK",
      "sceneGoal": "本场景目标",
      "location": "地点",
      "characters": ["人物"],
      "conflict": "冲突",
      "tensionTarget": 70,
      "coolPointTarget": 65,
      "hookRequirement": "钩子要求",
      "requiredEvents": ["必须发生的事件"],
      "requiredStateChanges": ["状态变化"],
      "relatedTemplates": ["使用模板"],
      "relatedForeshadowing": ["相关伏笔"]
    }
  ]
}
`)

promptService.registerTemplate('scene_write', `
你是长篇网文写手。请根据单场景上下文生成本场景正文，保持项目既定风格和章节大纲目标。

【场景上下文】
{{sceneContext}}

只返回 JSON：
{
  "content": "场景正文",
  "usedTemplates": ["模板"],
  "usedRules": ["规则"],
  "wordCount": 900
}
`)

promptService.registerTemplate('scene_validate', `
你是长篇网文场景校验编辑。请校验场景是否达成目标，是否保持人物、世界观、冲突、节奏、张力和钩子质量。

【场景上下文】
{{sceneContext}}

只返回 JSON：
{
  "overallScore": 82,
  "goalAchieved": true,
  "consistencyScore": 80,
  "characterScore": 80,
  "conflictScore": 80,
  "rhythmScore": 80,
  "tensionScore": 80,
  "hookScore": 80,
  "problems": ["问题"],
  "suggestions": ["建议"],
  "needsRepair": false,
  "repairInstructions": "修复说明"
}
`)

promptService.registerTemplate('scene_repair', `
你是长篇网文局部修复编辑。请只修复当前场景的问题，不改变章节大纲目标，不引入新的世界观设定。

【修复上下文】
{{repairContext}}

只返回 JSON：
{
  "afterContent": "修复后的场景正文",
  "repairResult": {
    "fixedProblems": ["已修复问题"],
    "notes": "修复说明"
  }
}
`)

promptService.registerTemplate('scene_state_patch', `
你是长篇小说状态记录员。请从场景正文中提取场景造成的状态变化，作为场景级补丁。

【场景上下文】
{{sceneContext}}

只返回 JSON：
{
  "characterChanges": [],
  "locationChanges": [],
  "conflictChanges": [],
  "foreshadowingChanges": [],
  "itemChanges": [],
  "powerChanges": [],
  "relationshipChanges": [],
  "eventCandidates": []
}
`)

promptService.registerTemplate('scene_compose', `
你是长篇网文章节合成编辑。请把多个场景正文合成为完整章节，补充自然过渡，统一语言风格，保留核心事件和结尾钩子。

【合成上下文】
{{compositionContext}}

只返回 JSON：
{
  "title": "章节标题",
  "composedContent": "完整章节正文",
  "transitionNotes": ["过渡说明"],
  "polishNotes": ["合成说明"],
  "wordCount": 3000
}
`)
