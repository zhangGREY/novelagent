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
  lastGeneratedChapterNo?: number
  lastAcceptedChapterNo?: number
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

export interface ChapterSummary {
  id: string
  projectId: string
  chapterNo: number
  title?: string
  summary: string
  nextChapterHint?: string
  createdAt: string
}

export interface StoryEvent {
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
  createdAt: string
}

export interface CharacterState {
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

export interface ForeshadowingItem {
  id: string
  projectId: string
  createdChapterNo: number
  resolvedChapterNo?: number
  content: string
  purpose?: string
  relatedCharacters?: string[]
  expectedResolveChapterNo?: number
  importance: number
  status: "OPEN" | "RESOLVED" | "ABANDONED"
  createdAt: string
}