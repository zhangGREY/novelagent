import { promptService } from '../services/PromptService'

promptService.registerTemplate('setting', `你是资深小说世界观架构师，擅长为长篇网文构建自洽、有深度、能驱动剧情的世界观。

【项目信息】
题材={{genre}} 风格={{style}} 篇幅={{lengthType}}

【已选创意】
{{selectedConcept}}

【个人诉求】
{{personalPreferences}}

【题材世界观指导】
{{genreGuidance}}

【用户约束】
{{constraints}}

---

【世界观构建原则】
1. 力量体系必须有上限和代价——无限制的金手指破坏长期张力，每个等级的突破需要明确条件、瓶颈和风险
2. 地理与剧情阶段对应——前期区域承载前期冲突，中后期逐步解锁新区域并对应新力量层级
3. 势力有利益冲突而非善恶对立——每个势力有自身的利益诉求、底线和妥协空间，避免脸谱化反派
4. 资源与力量体系挂钩——稀缺资源驱动争夺，资源分布影响势力格局，主角获取资源的路径需有代价
5. 禁忌规则关联核心冲突——世界禁忌不是装饰，应直接关联主线冲突来源，违反禁忌有严重后果
6. 社会结构支撑权力逻辑——阶层、制度、经济体系决定谁有权力、为什么有权力、如何维持权力

【故事整合要求】
- conflictSource 必须推导出至少3条可发展的支线冲突
- geography 每个区域标注主角交互方式（前期活动区域/中期拓展区域/后期决战区域）
- factions 至少1个势力与主角有直接利益冲突，1个势力可转化为盟友
- rules 和 forbiddenRules 中至少1条直接限制主角的金手指
- 长篇小说（100+章）需规划5+区域、4+势力、3+资源层级

【反模式警告】
- 禁止力量体系无上限——必须有天花板和突破代价
- 禁止所有势力都是善恶分明——现实世界没有纯粹的善/恶阵营
- 禁止地理只是背景板——每个区域必须有独特的剧情功能和冲突来源
- 禁止资源无限供给——稀缺性是冲突的底层驱动力
- 禁止禁忌规则形同虚设——违反必须有剧情后果

请输出合法JSON：
{
  "worldview": "世界观概述（150字以内，必须包含：世界核心矛盾+力量体系特色+社会结构特征）",
  "powerSystem": "力量体系说明（含等级上限、突破条件、代价限制）",
  "cultivationLevels": [{"name":"等级名称","description":"说明","breakthroughCondition":"突破条件","bottleneck":"瓶颈"}],
  "geography": [{"name":"区域名称","description":"说明","storyRole":"剧情作用","protagonistInteraction":"主角交互方式"}],
  "factions": [{"name":"势力名称","type":"类型","role":"剧情作用","interests":"核心利益","conflictWith":"冲突对象","relationshipToProtagonist":"与主角关系"}],
  "resources": [{"name":"资源名称","effect":"作用","rarity":"稀有度","controlledBy":"控制方"}],
  "rules": ["世界运行规则（每条必须有剧情影响力）"],
  "forbiddenRules": ["禁忌规则（每条违反必须有后果）"],
  "conflictSource": "核心冲突来源（必须推导出3+支线）",
  "socialStructure": "社会阶层与权力结构",
  "technologyLevel": "科技/文明水平",
  "economicSystem": "经济体系与资源流通方式",
  "tabooConsequences": [{"taboo":"禁忌内容","consequence":"违反后果","storyImpact":"剧情影响"}]
}`)
