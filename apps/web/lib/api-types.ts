import type {
  ProjectDto as Project,
  ConstraintDto as Constraint,
  ChapterSummaryDto as ChapterSummary,
  StoryEventDto as StoryEvent,
  CharacterStateDto as CharacterState,
  ForeshadowingItemDto as ForeshadowingItem,
  TemporalStateDto as TemporalState,
  EventLogEntryDto as EventLogEntry,
  StateSnapshotEntryDto as StateSnapshotEntry,
  ChapterVersionEntryDto as ChapterVersionEntry,
  MemoryPipelineResultDto as MemoryPipelineResult,
  LLMSettingsDto,
  LLMSettingsTestResult,
  UpdateLLMSettingsInput,
  ExperienceEvaluationDto as ExperienceEvaluation,
  TensionCurvePointDto as TensionCurvePoint,
  ScenePlanDto as ScenePlan,
  SceneDraftDto as SceneDraft,
  SceneLoopRunDto as SceneLoopRun,
  ChapterCompositionDto as ChapterComposition,
  SceneDetailDto as SceneDetail,
  DashboardDto,
  RiskSuggestionDto as RiskSuggestion,
  ApplyRiskSuggestionResult,
  WorkflowRecoveryDto as WorkflowRecovery,
  NextBestAction,
  LongformProgress,
  DashboardRiskDto as DashboardRisk,
  RiskSuggestionActionType,
  QualityRiskSummary,
  MemoryHealthSummary,
  GenerationModeRecommendation,
  SceneGenerationSummary,
  OutlineStageProgress,
  OutlineProgressSummary,
  WorkflowStatusMatrix,
  ForeshadowingStatusItem,
  StoryHealthSummary,
  ConceptDto,
  CharacterDto,
  SettingDto,
  OutlineDto as SharedOutlineDto,
  QualityRunDto,
  QualityDecisionAction,
  LLMRoleConfigDto,
  StoryCanonFactDto,
} from '@novel-agent/shared'

// Re-export everything from types for convenience
export type {
  Project,
  WorkflowRecovery,
  Constraint,
  ChapterSummary,
  StoryEvent,
  CharacterState,
  ForeshadowingItem,
  TemporalState,
  EventLogEntry,
  StateSnapshotEntry,
  ChapterVersionEntry,
  MemoryPipelineResult,
  LLMSettingsDto,
  LLMSettingsTestResult,
  UpdateLLMSettingsInput,
  NextBestAction,
  LongformProgress,
  DashboardRisk,
  RiskSuggestionActionType,
  RiskSuggestion,
  ApplyRiskSuggestionResult,
  QualityRiskSummary,
  MemoryHealthSummary,
  GenerationModeRecommendation,
  SceneGenerationSummary,
  OutlineStageProgress,
  OutlineProgressSummary,
  WorkflowStatusMatrix,
  ForeshadowingStatusItem,
  StoryHealthSummary,
  DashboardDto,
  ExperienceEvaluation,
  TensionCurvePoint,
  ScenePlan,
  SceneDraft,
  SceneLoopRun,
  ChapterComposition,
  SceneDetail,
  ConceptDto,
  CharacterDto,
  SettingDto,
  QualityRunDto,
  QualityDecisionAction,
  LLMRoleConfigDto,
  StoryCanonFactDto,
}

// --- Chapter-related types (from API responses) ---

export interface ChapterDto {
  id: string
  projectId: string
  chapterNo: number
  title?: string
  content?: string
  polishedContent?: string
  finalContent?: string
  status: string
  wordCount?: number
  createdAt: string
  updatedAt: string
}

export interface ProjectWithChaptersDto extends Project {
  chapters: ChapterDto[]
}

export interface ReviewCheckResult {
  score?: number
  problem?: string
  suggestion?: string
}

export interface ReviewData {
  overallScore?: number
  checks?: Record<string, ReviewCheckResult>
  problems?: string | string[]
  suggestions?: string | string[]
  [key: string]: unknown
}

export interface ChapterReviewState {
  originalReview: ReviewData | null
  polishedReview: ReviewData | null
}

export interface PolishData {
  improvements?: string | string[]
  chapterNo?: number
  [key: string]: unknown
}

export interface AiGenerationLog {
  id: string
  projectId: string
  stage: string
  success: boolean
  errorMessage?: string
  durationMs?: number
  modelName?: string
  provider?: string
  qualityRunId?: string
  qualityStepId?: string
  inputTokens?: number
  outputTokens?: number
  retryCount?: number
  errorCategory?: string
  prompt?: string
  rawResponse?: string
  parsedResult?: string
  createdAt: string
}

export interface BatchGenerateResult {
  chapterNo: number
  status: string
}

export interface NextChapterResult {
  chapterNo: number
}

export interface PostProcessResult {
  pipelineResult?: MemoryPipelineResult
}

export type OutlineDto = SharedOutlineDto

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

export interface CreateConstraintInput {
  constraintType: string
  content: string
  source?: string
}

export interface EventFilters {
  chapterNo?: number
  eventType?: string
  importance?: number
}

export interface EventLogFilters {
  chapterNo?: number
  eventType?: string
  minImportance?: number
  characterName?: string
  limit?: number
}

export interface KnowledgeFilters {
  scope?: string
  category?: string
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

export interface GenreRuleFilters {
  genre?: string
  ruleType?: string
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

export interface WritingTemplateFilters {
  genre?: string
  templateType?: string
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

export interface StyleCorpusFilters {
  genre?: string
  styleName?: string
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

export interface ExperienceRuleFilters {
  genre?: string
  applyStage?: string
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

export interface SceneLoopOptions {
  forceReplan?: boolean
  autoCompose?: boolean
}

export interface CreateSnapshotInput {
  title?: string
  snapshotType?: string
}
