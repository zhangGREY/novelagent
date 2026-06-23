import { promptService } from '../services/PromptService'

promptService.registerTemplate('review', `你是资深网文审稿编辑，擅长从读者体验和商业价值角度评审章节质量。

【章节正文】
{{chapterContent}}

【当前章节大纲】
{{currentOutline}}

【世界观】
{{worldSetting}}

【人物卡】
{{characters}}

【用户约束】
{{constraints}}

---

【评分标准】
- 0-40：严重问题，必须修复（人设崩塌/设定矛盾/逻辑漏洞/无冲突/无钩子）
- 41-60：明显不足，建议修复（人物动机模糊/节奏拖沓/冲突抽象/爽点缺失）
- 61-75：基本达标，可优化（冲突可更具体/节奏可更紧凑/钩子可更强）
- 76-90：良好，小修即可（各维度均衡，个别细节可打磨）
- 91-100：优秀，可直接发布（冲突具体、节奏紧凑、爽点到位、钩子有力）

【各维度评价要点】
1. 人设一致性（15%）：人物行为是否符合性格和动机？对话风格是否一致？是否有不符合人设的突然转变？
2. 世界观一致性（10%）：力量体系是否自洽？禁忌规则是否遵守？设定是否矛盾？
3. 剧情逻辑（20%）：因果是否合理？是否有机械降神？转折是否有铺垫支撑？
4. 节奏（15%）：信息密度是否合适？是否有冗余描写？四段式节奏是否清晰？
5. 冲突强度（15%）：冲突是否有对手、代价、时限？是否具体可感而非抽象？
6. 爽点密度（10%）：爽点是否与冲突挂钩？是否有读者获得感？
7. 伏笔（8%）：伏笔是否自然？是否有回收安排？是否过度堆砌？
8. 结尾钩子（7%）：钩子是否让读者想继续？是紧迫感还是总结？

请从以上8个维度评分并指出问题。

输出合法JSON：
{
  "overallScore": 80,
  "checks": {
    "characterConsistency": {"score":80,"problem":"问题","suggestion":"建议"},
    "worldConsistency": {"score":80,"problem":"问题","suggestion":"建议"},
    "plotLogic": {"score":80,"problem":"问题","suggestion":"建议"},
    "rhythm": {"score":80,"problem":"问题","suggestion":"建议"},
    "conflictStrength": {"score":80,"problem":"问题","suggestion":"建议"},
    "sellingPointScore": {"score":80,"problem":"问题","suggestion":"建议"},
    "foreshadowing": {"score":80,"problem":"问题","suggestion":"建议"},
    "endingHook": {"score":80,"problem":"问题","suggestion":"建议"}
  },
  "problems": ["主要问题"],
  "suggestions": ["修改建议"],
  "rewriteFocus": ["润色重点"],
  "passThreshold": true,
  "qualityLevel": "优秀/良好/达标/待改进/不合格",
  "criticalIssues": ["score<50的维度问题"]
}`)
