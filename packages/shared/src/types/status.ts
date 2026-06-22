export enum ProjectStatus {
  INIT = "INIT",
  CONCEPT_GENERATING = "CONCEPT_GENERATING",
  CONCEPT_GENERATED = "CONCEPT_GENERATED",
  CONCEPT_SELECTED = "CONCEPT_SELECTED",
  SETTING_GENERATING = "SETTING_GENERATING",
  SETTING_GENERATED = "SETTING_GENERATED",
  CHARACTER_GENERATING = "CHARACTER_GENERATING",
  CHARACTER_GENERATED = "CHARACTER_GENERATED",
  OUTLINE_GENERATING = "OUTLINE_GENERATING",
  OUTLINE_GENERATED = "OUTLINE_GENERATED",
  CHAPTER_GENERATING = "CHAPTER_GENERATING",
  CHAPTER_GENERATED = "CHAPTER_GENERATED",
  CHAPTER_REVIEWING = "CHAPTER_REVIEWING",
  CHAPTER_REVIEWED = "CHAPTER_REVIEWED",
  CHAPTER_POLISHING = "CHAPTER_POLISHING",
  CHAPTER_POLISHED = "CHAPTER_POLISHED",
  CHAPTER_POST_PROCESSING = "CHAPTER_POST_PROCESSING",
  CHAPTER_POST_PROCESSING_FAILED = "CHAPTER_POST_PROCESSING_FAILED",
  CHAPTER_POST_PROCESSED = "CHAPTER_POST_PROCESSED",
  BATCH_GENERATING = "BATCH_GENERATING",
  READY_FOR_NEXT_CHAPTER = "READY_FOR_NEXT_CHAPTER",
  FAILED = "FAILED",
}

// State transition map: action -> allowed source statuses
export const STATE_TRANSITIONS: Record<string, string[]> = {
  generateConcepts: [ProjectStatus.INIT, ProjectStatus.FAILED],
  selectConcept: [ProjectStatus.CONCEPT_GENERATED],
  generateSetting: [ProjectStatus.CONCEPT_SELECTED],
  generateCharacters: [ProjectStatus.SETTING_GENERATED],
  generateOutline: [ProjectStatus.CHARACTER_GENERATED],
  generateChapter: [ProjectStatus.OUTLINE_GENERATED, ProjectStatus.READY_FOR_NEXT_CHAPTER],
  reviewChapter: [ProjectStatus.CHAPTER_GENERATED],
  reReviewChapter: [ProjectStatus.CHAPTER_REVIEWED],
  polishChapter: [ProjectStatus.CHAPTER_REVIEWED, ProjectStatus.CHAPTER_POLISHED, ProjectStatus.CHAPTER_POLISHING],
  acceptChapter: [ProjectStatus.CHAPTER_POLISHED],
  acceptOriginalChapter: [ProjectStatus.CHAPTER_REVIEWED, ProjectStatus.CHAPTER_POLISHED, ProjectStatus.CHAPTER_POLISHING],
  postProcess: [ProjectStatus.CHAPTER_POST_PROCESSING],
  nextChapter: [ProjectStatus.CHAPTER_POST_PROCESSED],
  retryPostProcess: [ProjectStatus.CHAPTER_POST_PROCESSING_FAILED],
  generateNextChapter: [ProjectStatus.READY_FOR_NEXT_CHAPTER],
  batchGenerateChapters: [ProjectStatus.READY_FOR_NEXT_CHAPTER],
  // Reset actions — allow going back to upstream stages before chapter generation
  resetToConceptGenerated: [ProjectStatus.CONCEPT_GENERATED, ProjectStatus.CONCEPT_SELECTED, ProjectStatus.SETTING_GENERATED, ProjectStatus.CHARACTER_GENERATED, ProjectStatus.OUTLINE_GENERATED],
  resetToConceptSelected: [ProjectStatus.CONCEPT_SELECTED, ProjectStatus.SETTING_GENERATED, ProjectStatus.CHARACTER_GENERATED, ProjectStatus.OUTLINE_GENERATED],
  resetToSettingGenerated: [ProjectStatus.SETTING_GENERATED, ProjectStatus.CHARACTER_GENERATED, ProjectStatus.OUTLINE_GENERATED],
  resetToCharacterGenerated: [ProjectStatus.CHARACTER_GENERATED, ProjectStatus.OUTLINE_GENERATED, ProjectStatus.READY_FOR_NEXT_CHAPTER],
  resetToOutlineGenerated: [ProjectStatus.OUTLINE_GENERATED, ProjectStatus.READY_FOR_NEXT_CHAPTER],
  resetToReadyForNextChapter: [ProjectStatus.READY_FOR_NEXT_CHAPTER],
  resetToInit: [ProjectStatus.INIT, ProjectStatus.CONCEPT_GENERATED, ProjectStatus.CONCEPT_SELECTED, ProjectStatus.SETTING_GENERATED, ProjectStatus.CHARACTER_GENERATED, ProjectStatus.OUTLINE_GENERATED, ProjectStatus.FAILED],
}

// Get all allowed actions from a given status
export function getAllowedActions(status: string): string[] {
  const actions: string[] = []
  for (const [action, allowedStatuses] of Object.entries(STATE_TRANSITIONS)) {
    if (allowedStatuses.includes(status)) actions.push(action)
  }
  return actions
}

// Alias kept for workflow UIs that describe actions as state transitions.
export function getAllowedTransitions(status: string): string[] {
  return getAllowedActions(status)
}

// Chinese label map for display
export const STATUS_LABELS: Record<string, string> = {
  INIT: "初始",
  CONCEPT_GENERATING: "生成创意中",
  CONCEPT_GENERATED: "创意已生成",
  CONCEPT_SELECTED: "创意已选择",
  SETTING_GENERATING: "生成世界观中",
  SETTING_GENERATED: "世界观已生成",
  CHARACTER_GENERATING: "生成人物中",
  CHARACTER_GENERATED: "人物已生成",
  OUTLINE_GENERATING: "生成大纲中",
  OUTLINE_GENERATED: "大纲已生成",
  CHAPTER_GENERATING: "生成章节中",
  CHAPTER_GENERATED: "章节已生成",
  CHAPTER_REVIEWING: "自检中",
  CHAPTER_REVIEWED: "自检完成",
  CHAPTER_POLISHING: "润色中",
  CHAPTER_POLISHED: "润色完成",
  CHAPTER_POST_PROCESSING: "后处理中",
  CHAPTER_POST_PROCESSING_FAILED: "后处理失败",
  CHAPTER_POST_PROCESSED: "后处理完成",
  BATCH_GENERATING: "批量生成中",
  READY_FOR_NEXT_CHAPTER: "准备下一章",
  FAILED: "失败",
}

// Action-oriented labels for dashboard/badge use
export const STATUS_ACTION_LABELS: Record<string, string> = {
  INIT: "待开始",
  CONCEPT_GENERATING: "生成创意中",
  CONCEPT_GENERATED: "待选择创意",
  CONCEPT_SELECTED: "创意已选择",
  SETTING_GENERATING: "生成世界观中",
  SETTING_GENERATED: "待生成人物",
  CHARACTER_GENERATING: "生成人物中",
  CHARACTER_GENERATED: "待生成大纲",
  OUTLINE_GENERATING: "生成大纲中",
  OUTLINE_GENERATED: "待生成章节",
  CHAPTER_GENERATING: "生成章节中",
  CHAPTER_GENERATED: "待自检",
  CHAPTER_REVIEWING: "自检中",
  CHAPTER_REVIEWED: "待润色",
  CHAPTER_POLISHING: "润色中",
  CHAPTER_POLISHED: "待接受",
  CHAPTER_POST_PROCESSING: "记忆写入中",
  CHAPTER_POST_PROCESSING_FAILED: "后处理失败",
  CHAPTER_POST_PROCESSED: "后处理完成",
  BATCH_GENERATING: "批量生成中",
  READY_FOR_NEXT_CHAPTER: "可生成下一章",
  FAILED: "生成失败",
  FINAL: "已接受",
}
