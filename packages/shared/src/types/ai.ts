export interface LLMGenerateInput {
  stage: string
  prompt: string
  model?: string
  temperature?: number
}

export interface LLMGenerateOutput {
  rawText: string
  modelName: string
  provider: string
  durationMs: number
}

export interface AiLogDto {
  id: string
  projectId?: string
  stage: string
  success: boolean
  errorMessage?: string
  durationMs?: number
  modelName?: string
  provider?: string
  createdAt: string
}