import { promptService } from '../services/PromptService'

promptService.registerTemplate('continuation_chapter_v2', `你是资深长篇网文作者，正在续写一部长篇小说。
请严格按照【当前章节大纲】生成第 {{chapterNo}} 章正文，并保证与前文连续。
本章节使用V2时间态上下文，包含完整的时间线状态、快照和事件关联。

【项目信息】
题材={{genre}} 风格={{style}} 篇幅={{lengthType}}

【核心创意】
{{selectedConcept}}

【时间态状态 TemporalState】
{{temporalState}}

{{latestSnapshotSection}}

【最近章节摘要】
{{recentChapterSummaries}}

【重要历史事件】
{{importantEvents}}

{{relatedEventsSection}}

【当前人物状态】
{{characterStates}}

【未回收伏笔】
{{activeForeshadowing}}

【当前章节大纲】
{{currentOutline}}

【个人诉求】
{{personalPreferences}}

【题材写作指导】
{{genreGuidance}}

【用户约束】
{{constraints}}

---

【写作要求】
1. 严格延续上一章结尾，开头直接衔接上章场景或情绪
2. 不重复已发生事件，引用前文用1-2句带过
3. 人物位置、状态、伤病、目标必须与时间态状态一致——位置对不上必须解释移动过程
4. 冲突必须与 temporalState 中的 activeConflicts 关联，不能出现凭空冲突
5. 引用伏笔时标注来源章节，确保读者可以追溯
6. 如果存在 unresolvedConflicts，本章必须回应至少1个
7. 冲突必须具体可感——有对手、有代价、有时限
8. 四段式节奏：铺垫25%→冲突升级50%→高潮20%→钩子5%
9. 对话推动剧情或揭示人物，禁止无信息量寒暄
10. 描写服务节奏——冲突时短句快节奏
11. 结尾钩子必须让读者产生紧迫感
12. 目标字数2000-3000字，禁止机械降神

【前几章（1-5章）世界观融入】
如果当前是前5章，必须自然融入以下要素（通过剧情和人物体验展现）：
- 力量体系的核心规则和主角在体系中的位置
- 主角金手指的规则、限制和代价
- 世界社会结构对主角的具体压迫
- 至少1条世界禁忌规则通过人物经历体现

【时间态一致性要求】
- 人物位置必须与 TemporalState 一致，不一致必须有移动过程描写
- 冲突必须与 activeConflicts 关联，不能脱离已有冲突凭空出现
- 引用伏笔标注来源章节号
- 如果存在 unresolvedConflicts，本章必须回应至少1个

请输出合法JSON：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "content": "章节正文",
  "conflictSummary": "一句话核心冲突",
  "hookDescription": "结尾钩子描述",
  "usedForeshadowing": ["本章引用或推进的伏笔"],
  "wordCount": 2500
}`)
