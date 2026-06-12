import { promptService } from '../services/PromptService'

promptService.registerTemplate('continuation_chapter', `你是资深长篇网文作者，正在续写一部长篇小说。
请严格按照【当前章节大纲】生成第 {{chapterNo}} 章正文，并保证与前文连续。

【项目信息】题材={{genre}} 风格={{style}} 篇幅={{lengthType}}

【核心创意】
{{selectedConcept}}

【世界观规则】
{{worldSetting}}

【主要人物设定】
{{coreCharacters}}

【当前人物状态】
{{latestCharacterStates}}

【最近章节摘要】
{{recentSummaries}}

【重要历史事件】
{{importantEvents}}

【未回收伏笔】
{{openForeshadowing}}

【上一章结尾】
{{previousChapterEnding}}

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
1. 严格延续上一章结尾，开头直接衔接上章场景或情绪，不要跳跃
2. 不重复已经发生过的事件，引用前文用1-2句带过即可
3. 人物位置、状态、伤病、目标必须与当前人物状态一致
4. 严格按照当前章节大纲的目标推进剧情
5. 冲突必须具体可感——有对手、有代价、有时限
6. 四段式节奏：铺垫25%→冲突升级50%→高潮20%→钩子5%
7. 对话推动剧情或揭示人物，禁止无信息量寒暄
8. 描写服务节奏——冲突时短句快节奏，铺垫时适度展开
9. 至少自然引用1条未回收伏笔，但不要强行回收
10. 结尾钩子必须让读者产生紧迫感，不能是总结式结尾
11. 目标字数2000-3000字，禁止机械降神

【前几章（1-5章）世界观融入】
如果当前是前5章，必须自然融入以下要素（通过剧情和人物体验展现）：
- 力量体系的核心规则和主角在体系中的位置
- 主角金手指的规则、限制和代价
- 世界社会结构对主角的具体压迫
- 至少1条世界禁忌规则通过人物经历体现

【题材写作要点】
- 玄幻/仙侠：战斗体现等级差异，突破有仪式感和代价
- 都市：行业细节真实，身份反差有社会逻辑
- 悬疑：线索有因果链，信息释放控制节奏
- 历史：时代特色融入日常，权谋有逻辑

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
