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
