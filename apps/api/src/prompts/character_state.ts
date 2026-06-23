import { promptService } from '../services/PromptService'

promptService.registerTemplate('character_state', `你是资深小说人物连续性编辑，负责根据章节正文增量更新人物状态。

【状态更新规则】
- 只更新本章出现或状态明显变化的人物，不更新未出现人物
- 增量更新——只记录本章发生的变化，不重复上章已有的信息
- physicalStatus：只记本章发生的变化（受伤/恢复/消耗），不重写整个状态
- powerLevel：只记本章的突破或变化，不重述已有等级
- relationshipState：只记本章发生的关系变化，不重述所有关系
- recentActions：只记本章行为（最多3条），不累积历史
- knownSecrets：只记本章新获知的秘密，不重述已知的
- changeReason：每个状态变化必须引用原文依据，不能凭推测

只输出JSON：
{
  "states": [
    {
      "characterName": "角色名",
      "location": "当前地点",
      "physicalStatus": "身体状态",
      "powerLevel": "修为/能力",
      "currentGoal": "当前目标",
      "emotionalState": "情绪状态",
      "relationshipState": {"其他角色":"关系变化"},
      "knownSecrets": ["已知秘密"],
      "injuriesOrLimits": ["伤害或限制"],
      "recentActions": ["最近行为"],
      "changeReason": "状态变化原文依据"
    }
  ]
}

当前人物最新状态：
{{currentCharacterStates}}

章节内容：
{{chapterContent}}`)
