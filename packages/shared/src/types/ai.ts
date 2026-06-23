export interface LLMGenerateInput {
  stage: string
  prompt: string
  provider?: string
  model?: string
  temperature?: number
  maxTokens?: number
}

export interface LLMGenerateOutput {
  rawText: string
  modelName: string
  provider: string
  durationMs: number
  inputTokens?: number
  outputTokens?: number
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

export interface LLMSettingsDto {
  provider: string
  model: string
  baseUrl: string
  hasApiKey: boolean
  apiKeyMasked?: string
  updatedAt?: string
}

export interface UpdateLLMSettingsInput {
  provider?: string
  model?: string
  baseUrl?: string
  apiKey?: string
}

export interface LLMSettingsTestInput extends UpdateLLMSettingsInput {}

export interface LLMSettingsTestResult {
  success: boolean
  error?: string
  model?: string
  provider?: string
}

export type WorkflowStepStatus = "blocked" | "ready" | "active" | "done" | "failed" | "running"
