export interface CreateProjectInput {
  title: string
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
  preferences?: {
    preferredTropes?: string[]
    avoidedTropes?: string[]
    emotionalTone?: string
    pacingPreference?: string
    moralAlignment?: string
    relationshipFocus?: string
    contentWarnings?: string[]
  }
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
  preferences?: Record<string, any>
  workflowMode?: 'QUALITY' | 'CLASSIC'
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
  preferences?: Record<string, any>
  workflowMode?: 'QUALITY' | 'CLASSIC'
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
  effectiveReviewScore?: number
  reviewScoreSource?: 'original' | 'polished'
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

export interface ConceptDto {
  id: string
  projectId?: string
  title: string
  logline: string
  summary: string
  sellingPoint: string
  protagonistName?: string
  coreHook?: string
  goldenFinger?: string
  worldHighlight?: string
  mainConflict?: string
  rhythm?: string
  recommendedReason?: string
  targetAudience?: string
  differentiation?: string
  riskFlags?: string[]
  isSelected?: boolean
  createdAt?: string
}

export interface CharacterDto {
  id: string
  projectId: string
  name: string
  role: string
  identity?: string
  personality?: string
  goal?: string
  motivation?: string
  secret?: string
  ability?: string
  weakness?: string
  growthArc?: string
  firstAppearanceChapter?: number
  relationship?: string
  innerConflict?: string
  arcMilestones?: string[]
  signatureLines?: string[]
  createdAt: string
  updatedAt: string
}

export interface SettingDto {
  id: string
  projectId: string
  worldview: string
  powerSystem?: string
  geography?: string
  factions?: string
  conflictSource?: string
  resources?: string
  taboos?: string
  socialStructure?: string
  technologyLevel?: string
  economicSystem?: string
  tabooConsequences?: string[]
  createdAt: string
  updatedAt: string
}

export interface OutlineDto {
  id: string
  projectId: string
  chapterNo: number
  chapterTitle: string
  chapterGoal?: string
  mainEvent?: string
  conflict?: string
  characterChange?: string
  foreshadowing?: string
  hook?: string
  expectedWordCount?: number
  tensionLevel?: number
  coolPointType?: string
  createdAt: string
  updatedAt: string
}

export interface ChapterSummaryDto {
  id: string
  projectId: string
  chapterNo: number
  title?: string
  summary: string
  keyEvents?: string
  characterChanges?: string
  newClues?: string
  foreshadowing?: string
  nextChapterHint?: string
  createdAt: string
}

export interface StoryEventDto {
  id: string
  projectId: string
  chapterNo: number
  eventType: string
  title: string
  description: string
  involvedCharacters: string[]
  location?: string
  cause?: string
  consequence?: string
  importance: number
  isResolved?: boolean
  createdAt: string
}

export interface CharacterStateDto {
  id: string
  projectId: string
  chapterNo: number
  characterName: string
  location?: string
  powerLevel?: string
  physicalStatus?: string
  emotionalState?: string
  currentGoal?: string
  relationshipState?: Record<string, string>
  knownSecrets?: string[]
  injuriesOrLimits?: string[]
  recentActions?: string[]
  createdAt: string
}

export interface ForeshadowingItemDto {
  id: string
  projectId: string
  createdChapterNo: number
  resolvedChapterNo?: number
  content: string
  purpose?: string
  relatedCharacters?: string[]
  expectedResolveChapterNo?: number
  importance: number
  status: 'OPEN' | 'RESOLVED' | 'ABANDONED'
  createdAt: string
}

/** Helper interfaces for TemporalState typed fields */
export interface ConflictItem {
  title: string
  status?: string
  detail?: string
  chapterNo?: number
  source?: 'temporal' | 'event_log' | 'outline'
  eventType?: string
}

export interface ForeshadowingRef {
  id: string
  content: string
  status: string
  createdChapterNo: number
  expectedResolveChapterNo?: number
}

export interface CharacterRef {
  name: string
  location?: string
  powerLevel?: string
  emotionalState?: string
  currentGoal?: string
}

export interface LocationRef {
  name: string
  description?: string
}

export interface WorldStateRef {
  era?: string
  atmosphere?: string
  keyChanges?: string[]
}

export interface PowerSystemRef {
  name?: string
  currentLevel?: string
  recentChanges?: string[]
}

export interface RelationshipRef {
  characters: string[]
  type: string
  status?: string
}

export interface TemporalStateDto {
  id: string
  projectId: string
  currentChapterNo: number
  currentVolumeNo?: number
  globalStorySummary: string
  currentVolumeSummary?: string
  currentArcSummary?: string
  activeConflicts: ConflictItem[]
  activeForeshadowing: ForeshadowingRef[]
  activeCharacters: CharacterRef[]
  currentLocations: LocationRef[]
  worldState: WorldStateRef
  powerSystemState?: PowerSystemRef
  relationshipState: RelationshipRef[]
  lastEventId?: string
  lastSnapshotId?: string
  createdAt: string
  updatedAt: string
}

export interface EventLogEntryDto {
  id: string
  projectId: string
  chapterNo: number
  sceneNo?: number
  eventType: string
  title: string
  detail: string
  participants: string[]
  relatedCharacters: string[]
  relatedLocations: string[]
  relatedFactions: string[]
  relatedForeshadowing: string[]
  cause?: string
  consequence?: string
  impactScope?: string
  importance: number
  source: string
  sourceId?: string
  createdAt: string
}

export interface StateSnapshotEntryDto {
  id: string
  projectId: string
  snapshotType: string
  chapterNo: number
  volumeNo?: number
  title: string
  summary: string
  stateData: Record<string, unknown>
  includedEvents: string[]
  includedChapters: number[]
  createdBy: string
  createdAt: string
}

export interface ChapterVersionEntryDto {
  id: string
  projectId: string
  chapterId: string
  chapterNo: number
  versionNo: number
  versionType: string
  title?: string
  content: string
  changeReason?: string
  source: string
  createdAt: string
}

export interface MemoryPipelineResultDto {
  chapterVersionCreated: boolean
  chapterSummaryId?: string
  eventLogCount: number
  characterStateCount: number
  foreshadowingCount: number
  temporalStateUpdated: boolean
  snapshotCreated: boolean
  snapshotId?: string
  liveStateCacheUpdated: boolean
  errors: string[]
}

export interface SceneRepairDto {
  id: string
  projectId: string
  chapterNo: number
  scenePlanId: string
  sceneDraftId: string
  repairRound: number
  beforeContent: string
  afterContent: string
  repairReason?: string
  repairResult?: string
  createdAt: string
}

export interface SceneStatePatchDto {
  id: string
  projectId: string
  chapterNo: number
  sceneNo: number
  sceneDraftId: string
  characterChanges?: string
  locationChanges?: string
  conflictChanges?: string
  foreshadowingChanges?: string
  eventCandidates?: string
  appliedToLiveState: boolean
  createdAt: string
}

export interface SceneDetailDto {
  plan: ScenePlanDto | null
  draft: SceneDraftDto | null
  validations: SceneValidationDto[]
  repairs: SceneRepairDto[]
  patches: SceneStatePatchDto[]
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
