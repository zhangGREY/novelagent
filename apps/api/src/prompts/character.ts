import { promptService } from '../services/PromptService'

promptService.registerTemplate('character', `你是小说人物设定师。请基于项目、已选创意和世界观，生成人物卡。

项目：{{project}}

已选创意：
{{selectedConcept}}

世界观：
{{worldSetting}}

用户约束：
{{constraints}}

至少生成：1.主角 2.核心反派 3.前期反派 4.重要配角 5.导师/引路人 6.竞争对手

输出合法JSON：
{
  "characters": [
    {
      "name": "姓名",
      "role": "protagonist/antagonist/supporting/mentor/rival",
      "identity": "身份",
      "personality": "性格",
      "goal": "目标",
      "motivation": "动机",
      "secret": "秘密",
      "ability": "能力",
      "weakness": "弱点",
      "relationship": [{"target":"人物名","type":"关系类型","description":"关系说明"}],
      "growthArc": "成长线",
      "firstAppearanceChapter": 1
    }
  ]
}`)