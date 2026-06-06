export interface CreateProjectInput {
  title: string
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
}

export interface UpdateProjectInput {
  title?: string
  genre?: string
  style?: string
  lengthType?: string
  userSeedPrompt?: string
  status?: string
  currentStage?: string
  selectedConceptId?: string
  lastGeneratedChapterNo?: number
  lastAcceptedChapterNo?: number
}

export interface ProjectDto {
  id: string
  title?: string
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
  status: string
  currentStage: string
  selectedConceptId?: string
  lastGeneratedChapterNo?: number
  lastAcceptedChapterNo?: number
  createdAt: string
  updatedAt: string
}

export interface WorkflowRecoveryDto {
  project: ProjectDto
  inferredStatus: string
  reason: string
  recoverable: boolean
  chapterNo?: number
}

export interface NextBestAction {
  type: string
  label: string
  description: string
  enabled: boolean
  route?: string
  payload?: Record<string, unknown>
}

export interface LongformProgress {
  targetChapterCount: number
  acceptedChapterNo: number
  generatedChapterNo: number
  currentChapterNo: number
  completionPercent: number
  currentPhase: string
  nextSnapshotChapter: number
  nextCreativeReviewChapter: number
  nextKnowledgeReviewChapter: number
  nextMainlineReviewChapter: number
}

export interface DashboardRiskDto {
  level: 'info' | 'warning' | 'danger'
  title: string
  description: string
  actionLabel?: string
}

export type RiskSuggestionActionType =
  | 'POLISH_CURRENT_CHAPTER'
  | 'OPEN_CHAPTER_DETAIL'
  | 'PATCH_NEXT_OUTLINE'
  | 'PATCH_FUTURE_OUTLINES'
  | 'CREATE_KNOWLEDGE_RULE'
  | 'OPEN_STORY_HEALTH'

export interface RiskSuggestionDto {
  id: string
  riskCode: string
  riskTitle: string
  title: string
  category: '立即修复' | '安排到后续章节' | '查看详情'
  recommended: boolean
  explanation: string
  reason: string
  impact: string
  expectedEffect: string
  requiresModel: boolean
  actionType: RiskSuggestionActionType
  buttonLabel: string
  enabled: boolean
  disabledReason?: string
  route?: string
  payload?: Record<string, unknown>
  previewChanges: string[]
}

export interface ApplyRiskSuggestionResult {
  suggestionId: string
  actionType: RiskSuggestionActionType
  applied: boolean
  changedOutlines: Array<{ id: string; chapterNo: number; chapterTitle: string }>
  createdKnowledgeEntryId?: string
  polishedChapterNo?: number
  route?: string
  message: string
  nextStep: string
}

export interface QualityRiskSummary {
  reviewScore?: number
  polishedReviewScore?: number
  reviewChapterNo?: number
  currentChapterNo?: number
  currentChapterReviewed?: boolean
  hasPolishedReview?: boolean
  experienceScore?: number
  experienceChapterNo?: number
  tensionScore?: number
  tensionChapterNo?: number
  tensionIsCurrentChapter?: boolean
  scoreScale?: '0-100'
  openForeshadowingCount: number
  needsAttention: boolean
  issues: string[]
}

export interface MemoryHealthSummary {
  acceptedChapterNo: number
  summaryCount: number
  eventCount: number
  characterStateCount: number
  openForeshadowingCount: number
  resolvedForeshadowingCount: number
  snapshotCount: number
  lastSnapshotChapter?: number
  chapterVersionCount: number
  hasLiveStateCache: boolean
  postProcessStatus: string
  emptyReason?: string
}

export interface GenerationModeRecommendation {
  recommendedMode: 'normal' | 'scene'
  label: string
  reasons: string[]
  chapterNo: number
}

export interface SceneGenerationSummary {
  chapterNo: number
  plannedScenes: number
  draftedScenes: number
  completedScenes: number
  repairedScenes: number
  failedScenes: number
  composed: boolean
  latestStatus?: string
}

export interface OutlineStageProgress {
  startChapterNo: number
  endChapterNo: number
  plannedCount: number
  generatedCount: number
  acceptedCount: number
  missingOutlineCount: number
  complete: boolean
}

export interface OutlineProgressSummary {
  plannedChapterCount: number
  generatedChapterCount: number
  acceptedChapterCount: number
  nextChapterNo: number
  nextOutlineReady: boolean
  stages: OutlineStageProgress[]
}

export interface WorkflowStatusMatrix {
  projectStatus: string
  projectStatusLabel: string
  currentStage: string
  currentChapterStatus?: string
  currentChapterStatusLabel?: string
  postProcessStatus: string
  memoryStatus: string
  sceneStatus: string
}

export interface ForeshadowingStatusItem {
  id: string
  content: string
  status: string
  importance: number
  createdChapterNo: number
  expectedResolveChapterNo?: number
  resolvedChapterNo?: number
  relatedCharacters?: string
}

export interface StoryHealthSummary {
  activeConflictCount: number
  activeConflicts: Array<{
    title: string
    status?: string
    detail?: string
    chapterNo?: number
    source?: 'temporal' | 'event_log' | 'outline'
    eventType?: string
  }>
  openForeshadowing: ForeshadowingStatusItem[]
  resolvedForeshadowingCount: number
  abandonedForeshadowingCount: number
  latestHook?: string
  nextOutlineHook?: string
  recentMissingConflictCount: number
  recentMissingHookCount: number
  recentMissingForeshadowingCount: number
}

export interface DashboardDto {
  project: ProjectDto
  model: {
    provider: string
    model: string
    baseUrl: string
    ready: boolean
    hasApiKey: boolean
  }
  currentChapter?: {
    id: string
    chapterNo: number
    title: string
    status: string
    wordCount?: number
    hasContent: boolean
    hasPolishedContent: boolean
    hasFinalContent: boolean
    updatedAt: string
  }
  nextAction: NextBestAction
  secondaryActions: NextBestAction[]
  longformProgress: LongformProgress
  qualityRisk: QualityRiskSummary
  memoryHealth: MemoryHealthSummary
  generationMode: GenerationModeRecommendation
  sceneSummary: SceneGenerationSummary
  outlineProgress: OutlineProgressSummary
  statusMatrix: WorkflowStatusMatrix
  storyHealth: StoryHealthSummary
  risks: DashboardRiskDto[]
  previews: {
    concepts: Array<{ id: string; title: string; selected: boolean; summary?: string }>
    worldSetting?: { worldview: string; powerSystem?: string }
    characters: Array<{ id: string; name: string; role: string; goal?: string }>
    nextOutline?: {
      id: string
      chapterNo: number
      chapterTitle: string
      chapterGoal?: string
      mainEvent?: string
      conflict?: string
      foreshadowing?: string
      hook?: string
      expectedWordCount?: number
    }
    latestLogs: Array<{
      id: string
      stage: string
      modelName?: string
      success: boolean
      errorMessage?: string
      durationMs?: number
      createdAt: string
    }>
  }
}

export interface CreateConstraintInput {
  constraintType: string
  content: string
  source?: string
}

export interface ConstraintDto {
  id: string
  projectId: string
  constraintType: string
  content: string
  source: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface KnowledgeEntryDto {
  id: string
  projectId?: string
  scope: string
  category: string
  title: string
  content: string
  tags?: string
  priority: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface GenreRuleDto {
  id: string
  genre: string
  ruleType: string
  title: string
  content: string
  examples?: string
  priority: number
  isActive: boolean
}

export interface WritingTemplateDto {
  id: string
  name: string
  templateType: string
  genre?: string
  description: string
  structure: string
  triggerTags?: string
  priority: number
  isActive: boolean
}

export interface StyleCorpusDto {
  id: string
  projectId?: string
  styleName: string
  genre?: string
  contentType: string
  sampleText: string
  styleNotes?: string
  tags?: string
  isActive: boolean
}

export interface ExperienceRuleDto {
  id: string
  ruleName: string
  ruleCategory: string
  applyStage: string
  genre?: string
  content: string
  checkPrompt?: string
  weight: number
  isActive: boolean
}

export interface ExperienceEvaluationDto {
  id: string
  projectId: string
  chapterId: string
  chapterNo: number
  overallScore: number
  coolPointScore?: number
  conflictScore?: number
  rhythmScore?: number
  hookScore?: number
  characterScore?: number
  commercialScore?: number
  problems?: string
  suggestions?: string
  matchedRules?: string
  usedTemplates?: string
  createdAt: string
}

export interface TensionCurvePointDto {
  id: string
  projectId: string
  chapterId?: string
  chapterNo: number
  conflictLevel: number
  coolPointLevel: number
  crisisLevel: number
  emotionLevel: number
  infoDensity: number
  hookLevel: number
  overallTension: number
  analysis?: string
  suggestions?: string
  createdAt: string
}

export interface ScenePlanDto {
  id: string
  projectId: string
  chapterNo: number
  sceneNo: number
  sceneTitle: string
  sceneType: string
  sceneGoal: string
  location?: string
  characters?: string
  conflict?: string
  tensionTarget: number
  coolPointTarget: number
  hookRequirement?: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface SceneDraftDto {
  id: string
  projectId: string
  chapterNo: number
  scenePlanId: string
  sceneNo: number
  content: string
  wordCount: number
  generationMode: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface SceneValidationDto {
  id: string
  projectId: string
  chapterNo: number
  scenePlanId: string
  sceneDraftId: string
  overallScore: number
  goalAchieved: boolean
  consistencyScore: number
  characterScore: number
  conflictScore: number
  rhythmScore: number
  tensionScore: number
  hookScore: number
  problems?: string
  suggestions?: string
  needsRepair: boolean
  repairInstructions?: string
  createdAt: string
}

export interface SceneLoopRunDto {
  id: string
  projectId: string
  chapterNo: number
  status: string
  totalScenes: number
  completedScenes: number
  repairedScenes: number
  failedScenes: number
  startedAt: string
  finishedAt?: string
  errorMessage?: string
}

export interface ChapterCompositionDto {
  id: string
  projectId: string
  chapterNo: number
  loopRunId?: string
  sceneDraftIds: string
  composedContent: string
  transitionNotes?: string
  polishNotes?: string
  wordCount: number
  createdAt: string
}

export interface ReactiveGenerationResultDto {
  loopRunId: string
  projectId: string
  chapterNo: number
  sceneCount: number
  repairedSceneCount: number
  failedSceneCount: number
  compositionId?: string
  chapterId?: string
  status: 'COMPLETED' | 'FAILED'
}
