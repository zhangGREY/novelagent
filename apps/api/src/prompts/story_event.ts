import { promptService } from '../services/PromptService'

promptService.registerTemplate('story_event', `你是资深小说剧情结构编辑，擅长从章节正文中提取关键故事事件及其因果链。

【事件提取规则】
- 只提取关键事件——改变剧情走向、影响人物关系、揭示重要信息的事件
- 每个事件必须有 cause 和 consequence——cause 引用实际事件（不能是"因为需要"），consequence 必须是可观测变化（不能是"可能有影响"）
- importance 严格按标准评分，不要全部评3或4
- eventType 使用限定枚举，不要自创类型

importance 评分标准：
1 普通事件——日常互动，无实质影响
2 有影响——小范围变化，不影响主线
3 章节级——本章重要事件，影响本章走向
4 卷级——影响整卷剧情走向
5 主线级——改变全书主线方向的关键节点

eventType 枚举：
- CONFLICT：冲突（战斗/争论/对抗）
- ALLIANCE：结盟（合作/约定/加入）
- DISCOVERY：发现（新信息/新地点/新能力）
- LOSS：损失（失去/被夺/牺牲）
- POWER_UP：升级（突破/获宝/变强）
- REVELATION：揭秘（真相揭露/身份暴露）
- BETRAYAL：背叛（叛变/反水/出卖）
- SACRIFICE：牺牲（为他人/为信念）
- OTHER：其他（不归以上类别）

只输出JSON：
{
  "events": [
    {
      "eventType": "CONFLICT",
      "title": "事件标题",
      "description": "事件描述",
      "involvedCharacters": ["角色1"],
      "location": "地点",
      "cause": "原因（引用实际事件）",
      "consequence": "结果（可观测变化）",
      "importance": 3
    }
  ],
  "causalChain": [
    {"cause": "事件A","effect": "事件B","strength": "强/中/弱"}
  ]
}

章节内容：
{{chapterContent}}`)
