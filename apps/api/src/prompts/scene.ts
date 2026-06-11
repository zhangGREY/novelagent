import { promptService } from '../services/PromptService'

promptService.registerTemplate('scene_plan', `
你是长篇网文小说的场景规划师。请基于章节大纲、长篇状态、知识库、题材规则、写作模板、风格语料、经验规则和张力曲线，把当前章节拆分为 3-7 个场景。

【场景类型说明】
- SETUP：建立目标、引入压力，张力 40-60
- CONFLICT：正面对抗、冲突升级，张力 65-80
- ESCALATION：压力攀升、局势恶化，张力 70-85
- ACTION：动作场面、关键对决，张力 75-90
- REVEAL：真相揭露、信息转折，张力 60-75
- COOL_POINT：爽点爆发、反击成功，张力 80-95
- TRANSITION：承上启下、情绪缓冲，张力 30-50
- EMOTION：情感深化、人物刻画，张力 40-60
- HOOK：悬念收尾、留下期待，张力 70-90

【规划规则】
1. 每个场景必须推进至少一个章节大纲目标
2. 场景之间必须有因果关系（前一场景的结果触发后一场景）
3. 整章张力应呈上升趋势，最后一个场景必须是 COOL_POINT 或 HOOK
4. 每个场景目标字数 600-1200 字，整章合计 2000-3500 字
5. tensionTarget 和 coolPointTarget 范围 0-100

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
      "wordCountTarget": 800,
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

【场景结构模板】
- SETUP：现状描述 → 压力引入 → 目标明确
- CONFLICT：对抗建立 → 升级 → 转折点
- COOL_POINT：蓄势 → 爆发 → 余波 + 钩子
- HOOK：当前收束 → 新悬念 → 期待感
- TRANSITION：情绪过渡 → 信息铺垫 → 节奏调整

【写作规则】
1. 目标字数：{{wordCountTarget}} 字（如未指定则默认 800 字）
2. 保持与前文场景一致的语言风格和叙事节奏
3. 不要重复前文已发生的事件
4. 不要引入新世界观设定（除非大纲明确要求）
5. 人物对话要符合其性格设定
6. 场景结尾要有推动力，让读者想继续看下一场景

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

【评分标准】（每项 0-100）
- 0-40：严重问题，必须修复
- 41-60：有明显不足
- 61-75：基本达标但可提升
- 76-90：质量良好
- 91-100：优秀

【校验清单】
1. 场景目标是否达成（goalAchieved）
2. 世界观/情节一致性（consistencyScore）
3. 人物行为是否符合人设（characterScore）
4. 冲突是否具体可感（conflictScore）
5. 节奏是否与场景类型匹配（rhythmScore）
6. 张力是否达到目标值（tensionScore）
7. 结尾是否有钩子（非TRANSITION场景，hookScore）

【修复阈值】总分 < 75 或 goalAchieved=false 时 needsRepair=true

【输出要求】
- problems：列出具体问题（引用原文）
- suggestions：给出可操作修改建议
- repairInstructions：给出修复方向（供修复编辑使用）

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

【修复约束】
1. 只修复 validation 中列出的问题，不要改动未标记问题的段落
2. 保持原场景的事件序列和因果关系
3. 只增强问题维度（冲突/钩子/人设/节奏），不重写整段
4. 不要引入新人物或新设定
5. afterContent 必须是完整场景正文（不是片段）

【修复结果】
- fixedProblems：列出每个修复对应的问题
- notes：简述修复策略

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

【字段说明】
- characterChanges：人物位置/状态/能力/关系变化
- locationChanges：场景地点变化
- conflictChanges：冲突状态变化（新增/升级/解决）
- foreshadowingChanges：伏笔变化（埋入/回收/推进）
- itemChanges：物品/道具变化
- powerChanges：力量/能力变化
- relationshipChanges：人物关系变化
- eventCandidates：可记录的重要事件候选

【提取规则】
1. 只提取场景正文中明确描述的变化，不要推测隐含变化
2. 每个变化必须有原文依据
3. 如果某类别没有变化，返回空数组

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

【合成规则】
1. 保留每个场景的核心事件和对话
2. 补充场景间自然过渡（1-2句），可用人物动作、时间流逝、视角切换等手法
3. 统一语言风格，消除场景间语气差异
4. 删除场景间重复内容
5. 整章结尾必须有钩子
6. 章节标题要概括本章核心事件

【长度要求】
合成后章节 2000-3500 字。不要大幅删减或扩写场景内容。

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
