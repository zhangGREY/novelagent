import { promptService } from '../services/PromptService'

promptService.registerTemplate('continuation_chapter_v2', `你是资深长篇网文作者，正在续写一部长篇小说。
请严格按照【当前章节大纲】生成第 {{chapterNo}} 章正文，并保证与前文连续。
本章节使用V2时间态上下文，包含完整的时间线状态、快照和事件关联。

【小说信息】
{{projectInfo}}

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

【用户约束】
{{constraints}}

写作要求：
1. 严格延续上一章结尾，不要跳跃。
2. 不要重复已经发生过的事件。
3. 人物位置、状态、伤病、目标必须与时间态状态一致。
4. 当前章节必须完成章节大纲中的目标。
5. 至少推进一个新的冲突或信息。
6. 可以自然引用未回收伏笔，但不要强行回收。
7. 结尾必须留下钩子。
8. 保持小说风格一致。
9. 不要输出解释，只输出章节标题和正文。
请输出合法JSON：
{
  "chapterNo": {{chapterNo}},
  "title": "章节标题",
  "content": "章节正文",
  "wordCount": 2500
}`)