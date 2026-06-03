import { promptService } from '../services/PromptService'

promptService.registerTemplate('character_state', `你是小说人物连续性编辑，请根据章节最终正文更新人物状态。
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
      "relationshipState": {
        "其他角色": "关系变化"
      },
      "knownSecrets": ["已知秘密"],
      "injuriesOrLimits": ["伤害或限制"],
      "recentActions": ["最近行为"]
    }
  ]
}

要求：只更新本章出现或状态明显变化的人物。不要擅自改变未出现人物的状态。

当前人物最新状态：
{{currentCharacterStates}}

章节内容：
{{chapterContent}}`)