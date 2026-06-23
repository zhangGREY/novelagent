export const QUALITY_MODEL_ROLES = [
  'planner',
  'writer',
  'consistencyReviewer',
  'narrativeReviewer',
  'styleReviewer',
  'editor',
  'finalReviewer',
  'memoryExtractor',
] as const

export type QualityModelRole = typeof QUALITY_MODEL_ROLES[number]

export enum QualityRunStatus {
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  WAITING_AUTHOR = 'WAITING_AUTHOR',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum QualityStepStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  PASSED = 'PASSED',
  NEEDS_REVISION = 'NEEDS_REVISION',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
  CANCELLED = 'CANCELLED',
}

export enum QualityStepType {
  BRIEF = 'BRIEF',
  DRAFT = 'DRAFT',
  SCENE_PLAN = 'SCENE_PLAN',
  SCENE_WRITE = 'SCENE_WRITE',
  SCENE_VALIDATE = 'SCENE_VALIDATE',
  SCENE_COMPOSE = 'SCENE_COMPOSE',
  CONSISTENCY_REVIEW = 'CONSISTENCY_REVIEW',
  NARRATIVE_REVIEW = 'NARRATIVE_REVIEW',
  STYLE_REVIEW = 'STYLE_REVIEW',
  REVISION = 'REVISION',
  FINAL_REVIEW = 'FINAL_REVIEW',
  MEMORY_EXTRACTION = 'MEMORY_EXTRACTION',
}

export enum QualityIssueSeverity {
  INFO = 'INFO',
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export enum QualityDecisionAction {
  ACCEPT_REVISED = 'ACCEPT_REVISED',
  ACCEPT_ORIGINAL = 'ACCEPT_ORIGINAL',
  REQUEST_REVISION = 'REQUEST_REVISION',
  OVERRIDE_ACCEPT = 'OVERRIDE_ACCEPT',
}

export const QUALITY_GATE_THRESHOLDS = {
  overall: 82,
  consistency: 88,
  narrative: 80,
  style: 78,
} as const

export interface QualityGateInput {
  overallScore: number
  consistencyScore: number
  narrativeScore: number
  styleScore: number
  openHighRiskIssueCount: number
}

export interface QualityGateResult extends QualityGateInput {
  passed: boolean
  reasons: string[]
}

export function evaluateQualityGate(input: QualityGateInput): Pick<QualityGateResult, 'passed' | 'reasons'> {
  const reasons: string[] = []
  if (input.openHighRiskIssueCount > 0) {
    reasons.push(`存在 ${input.openHighRiskIssueCount} 个未解决的高风险一致性问题`)
  }
  if (input.overallScore < QUALITY_GATE_THRESHOLDS.overall) {
    reasons.push(`综合分 ${input.overallScore} 低于 ${QUALITY_GATE_THRESHOLDS.overall}`)
  }
  if (input.consistencyScore < QUALITY_GATE_THRESHOLDS.consistency) {
    reasons.push(`一致性分 ${input.consistencyScore} 低于 ${QUALITY_GATE_THRESHOLDS.consistency}`)
  }
  if (input.narrativeScore < QUALITY_GATE_THRESHOLDS.narrative) {
    reasons.push(`剧情分 ${input.narrativeScore} 低于 ${QUALITY_GATE_THRESHOLDS.narrative}`)
  }
  if (input.styleScore < QUALITY_GATE_THRESHOLDS.style) {
    reasons.push(`语言分 ${input.styleScore} 低于 ${QUALITY_GATE_THRESHOLDS.style}`)
  }
  return { passed: reasons.length === 0, reasons }
}

export interface QualityIssueDto {
  id: string
  dimension: string
  severity: QualityIssueSeverity | string
  code: string
  message: string
  evidence: string
  canonFactId?: string
  canonSource?: string
  suggestedFix?: string
  status: string
}

export interface QualityStepDto {
  id: string
  stepType: QualityStepType | string
  round: number
  role: QualityModelRole | string
  status: QualityStepStatus | string
  modelName?: string
  provider?: string
  output?: unknown
  attemptCount: number
  inputTokens?: number
  outputTokens?: number
  estimatedCost?: number
  durationMs?: number
  errorCategory?: string
  errorMessage?: string
  startedAt?: string
  completedAt?: string
}

export interface QualityDecisionDto {
  id: string
  action: QualityDecisionAction | string
  versionId?: string
  overrideReason?: string
  createdAt: string
}

export interface QualityRunDto {
  id: string
  projectId: string
  chapterNo: number
  mode: 'chapter' | 'scene'
  status: QualityRunStatus | string
  currentStep?: QualityStepType | string
  callBudget: number
  callCount: number
  revisionRound: number
  cancelRequested: boolean
  draftVersionId?: string
  revisedVersionId?: string
  acceptedVersionId?: string
  gateResult?: QualityGateResult
  errorMessage?: string
  steps: QualityStepDto[]
  issues: QualityIssueDto[]
  decisions: QualityDecisionDto[]
  createdAt: string
  updatedAt: string
}

export interface StoryCanonFactDto {
  id: string
  projectId: string
  category: string
  subject: string
  predicate: string
  value: string
  sourceType: string
  sourceId: string
  evidence?: string
  validFromChapter: number
  validToChapter?: number
  status: string
}

export interface LLMRoleConfigDto {
  role: QualityModelRole
  provider?: string
  model?: string
  temperature?: number
  maxTokens?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  inherited: boolean
}
