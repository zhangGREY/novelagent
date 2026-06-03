export interface LLMConfig {
  provider: string   // 'mock' | 'openai'
  model: string
  apiKey: string
  baseUrl: string
}

class LLMConfigStore {
  private config: LLMConfig

  constructor() {
    this.config = {
      provider: process.env.LLM_PROVIDER || 'mock',
      model: process.env.LLM_MODEL || 'mock-model',
      apiKey: process.env.OPENAI_API_KEY || '',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    }
  }

  getConfig(): LLMConfig {
    return { ...this.config }
  }

  setConfig(partial: Partial<LLMConfig>): LLMConfig {
    if (partial.provider !== undefined) { this.config.provider = partial.provider; process.env.LLM_PROVIDER = partial.provider }
    if (partial.model !== undefined) { this.config.model = partial.model; process.env.LLM_MODEL = partial.model }
    if (partial.apiKey !== undefined) { this.config.apiKey = partial.apiKey; process.env.OPENAI_API_KEY = partial.apiKey }
    if (partial.baseUrl !== undefined) { this.config.baseUrl = partial.baseUrl; process.env.OPENAI_BASE_URL = partial.baseUrl }
    return this.getConfig()
  }

  /** Test the current config by making a simple API call */
  async testConfig(): Promise<{ success: boolean; error?: string; model?: string }> {
    if (this.config.provider === 'mock') return { success: true, model: 'mock-model' }
    try {
      const response = await fetch(this.config.baseUrl + '/models', {
        headers: { Authorization: 'Bearer ' + this.config.apiKey },
      })
      if (!response.ok) return { success: false, error: 'API returned ' + response.status }
      const data = await response.json()
      return { success: true, model: this.config.model }
    } catch (e: any) {
      return { success: false, error: e.message }
    }
  }
}

export const llmConfigStore = new LLMConfigStore()