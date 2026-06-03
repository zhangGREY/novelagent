export interface Project {
  id: string
  title?: string
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
  status: string
  currentStage: string
  selectedConceptId?: string
  createdAt: string
  updatedAt: string
}

export interface Concept {
  id: string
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
}

export interface Constraint {
  id: string
  projectId: string
  constraintType: string
  content: string
  source: string
  isActive: boolean
}