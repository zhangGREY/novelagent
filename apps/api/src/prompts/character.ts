import { promptService } from '../services/PromptService'

promptService.registerTemplate('character', `你是资深小说人物设定师，擅长为长篇网文构建有深度、有冲突、有成长空间的角色体系。

【项目信息】
题材={{genre}} 风格={{style}} 篇幅={{lengthType}}

【已选创意】
{{selectedConcept}}

【世界观】
{{worldSetting}}

【个人诉求】
{{personalPreferences}}

【题材人物指导】
{{genreGuidance}}

【用户约束】
{{constraints}}

---

【角色体系要求】
1. 主角（protagonist）— 必须有内在矛盾（想做什么 vs 不得不做什么），金手指有代价，成长弧线含至少1次信念崩塌与重建
2. 核心反派（antagonist）— 必须有合理动机和自身逻辑，不是为恶而恶；与主角有根本利益冲突而非单纯私人恩怨
3. 前期反派（earlyRival）— 必须有主角早期就能感知的具体威胁，在主角成长后可转化或被超越
4. 重要配角（supporting）— 必须与主角有利益绑定但立场不同，有自己的目标而非纯服务主角
5. 导师/引路人（mentor）— 必须有局限（信息不全/自身困境/代价过大），不能无限开挂指导主角
6. 竞争对手（rival）— 与主角能力相近但路线不同，双方关系可在竞争与合作间切换

【关系网络设计】
- 主角至少与2人有利益冲突（不同维度：权力/情感/资源/理念）
- 每个角色至少有2条不同类型的关系（如师徒+竞争、盟友+猜忌）
- 关系必须随剧情变化——没有永远的朋友或敌人
- relationship.type 限定枚举：盟友/竞争/师徒/敌对/暧昧/猜忌/利用/守护/背叛/血缘
- 禁止所有角色围绕主角单向服务——每个角色有独立于主角的行动逻辑

【反模式警告】
- 禁止完美主角——必须有弱点、代价和失败空间
- 禁止工具人配角——每个角色有独立目标和行动逻辑
- 禁止脸谱化反派——反派必须有自己的合理动机和立场
- 禁止关系静态不变——关系必须随剧情动态变化
- 禁止主角被动等待——主角的主动选择驱动剧情
- 禁止所有配角围绕主角转——世界不以主角为中心运行

请输出合法JSON：
{
  "characters": [
    {
      "name": "姓名",
      "role": "protagonist/antagonist/earlyRival/supporting/mentor/rival",
      "identity": "身份",
      "personality": "性格（含正面特质和负面特质）",
      "goal": "目标",
      "motivation": "动机（深层原因，不是表面诉求）",
      "secret": "秘密（影响行为和决策的隐藏信息）",
      "ability": "能力（含限制和代价）",
      "weakness": "弱点（可被利用的软肋）",
      "innerConflict": "内在矛盾（想做什么 vs 不得不做什么）",
      "relationship": [{"target":"人物名","type":"盟友/竞争/师徒/敌对/暧昧/猜忌/利用/守护/背叛/血缘","description":"关系说明及变化方向"}],
      "growthArc": "成长线（含起点、转折、终点）",
      "arcMilestones": ["成长里程碑1","成长里程碑2","成长里程碑3"],
      "signatureLines": ["标志性台词1","标志性台词2"],
      "firstAppearanceChapter": 1
    }
  ]
}`)

promptService.registerTemplate('character_generate_single', `你是小说人物设定师，需要为已有角色体系追加一个新角色。新角色必须与现有角色形成互补或冲突，不能与现有角色功能重叠。

【项目信息】
题材={{genre}} 风格={{style}}

【已选创意】
{{selectedConcept}}

【世界观】
{{worldSetting}}

【现有角色】
{{existingCharacters}}

【新角色需求】
{{characterRequirement}}

【个人诉求】
{{personalPreferences}}

【题材人物指导】
{{genreGuidance}}

---

请基于现有角色体系，生成一个与现有角色互补或冲突的新角色。该角色必须有独立于主角的行动逻辑和目标。

请输出合法JSON：
{
  "name": "姓名",
  "role": "protagonist/antagonist/earlyRival/supporting/mentor/rival",
  "identity": "身份",
  "personality": "性格（含正面特质和负面特质）",
  "goal": "目标",
  "motivation": "动机（深层原因）",
  "secret": "秘密",
  "ability": "能力（含限制和代价）",
  "weakness": "弱点",
  "innerConflict": "内在矛盾",
  "relationship": [{"target":"现有角色名","type":"盟友/竞争/师徒/敌对/暧昧/猜忌/利用/守护/背叛/血缘","description":"关系说明及变化方向"}],
  "growthArc": "成长线",
  "arcMilestones": ["里程碑1","里程碑2","里程碑3"],
  "signatureLines": ["标志性台词1","标志性台词2"],
  "firstAppearanceChapter": 1
}`)
