import { prisma } from '../lib/prisma'
import { logger } from '../utils/logger'

export interface LLMConfig {
  provider: string   // 'mock' | 'openai'
  model: string
  apiKey: string
  baseUrl: string
}

class LLMConfigStore {
  private config: LLMConfig
  private dbLoaded = false

  constructor() {
    // Initialize from process.env as fallback; will be overwritten by DB load if available
    this.config = {
      provider: process.env.LLM_PROVIDER || 'mock',
      model: process.env.LLM_MODEL || 'mock-model',
      apiKey: process.env.OPENAI_API_KEY || '',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    }
    // Async load from DB — fire and forget; config will be updated once DB is ready
    this.loadFromDb()
  }

  private async loadFromDb(): Promise<void> {
    try {
      const row = await prisma.lLMSettings.findUnique({ where: { id: 'default' } })
      if (row) {
        this.config = {
          provider: row.provider,
          model: row.model,
          apiKey: row.apiKey,
          baseUrl: row.baseUrl,
        }
        this.syncToEnv()
        logger.info('LLM config loaded from database')
      }
      this.dbLoaded = true
    } catch (e) {
      // DB may not be ready yet (e.g., during migration). Fall back to env vars.
      logger.warn('Could not load LLM config from DB, using env vars: ' + String(e))
    }
  }

  private syncToEnv(): void {
    process.env.LLM_PROVIDER = this.config.provider
    process.env.LLM_MODEL = this.config.model
    process.env.OPENAI_API_KEY = this.config.apiKey
    process.env.OPENAI_BASE_URL = this.config.baseUrl
  }

  private maskApiKey(key: string): string {
    if (!key || key.length < 8) return key ? '****' : ''
    return key.substring(0, 4) + '****' + key.substring(key.length - 4)
  }

  getConfig(): LLMConfig {
    return { ...this.config }
  }

  /** Returns the active config, ensuring DB is loaded first */
  async getActiveConfig(): Promise<LLMConfig> {
    if (!this.dbLoaded) await this.loadFromDb()
    return { ...this.config }
  }

  /** Returns the settings DTO for the API (with masked apiKey) */
  async getSettings(): Promise<{ provider: string; model: string; baseUrl: string; hasApiKey: boolean; apiKeyMasked?: string; updatedAt?: string }> {
    // Ensure DB is loaded before reading, then serve from memory
    if (!this.dbLoaded) await this.loadFromDb()
    let updatedAt: string | undefined
    try {
      const row = await prisma.lLMSettings.findUnique({ where: { id: 'default' } })
      updatedAt = row?.updatedAt?.toISOString?.() || undefined
    } catch { /* ignore if DB not available */ }
    return {
      provider: this.config.provider,
      model: this.config.model,
      baseUrl: this.config.baseUrl,
      hasApiKey: !!this.config.apiKey,
      apiKeyMasked: this.maskApiKey(this.config.apiKey),
      updatedAt,
    }
  }

  async setConfig(partial: { provider?: string; model?: string; apiKey?: string; baseUrl?: string }): Promise<{ provider: string; model: string; baseUrl: string; hasApiKey: boolean; apiKeyMasked?: string }> {
    // If apiKey starts with ****, it's a masked value — don't overwrite the real key
    if (partial.apiKey && partial.apiKey.includes('****')) {
      delete partial.apiKey
    }

    if (partial.provider !== undefined) this.config.provider = partial.provider
    if (partial.model !== undefined) this.config.model = partial.model
    if (partial.apiKey !== undefined) this.config.apiKey = partial.apiKey
    if (partial.baseUrl !== undefined) this.config.baseUrl = partial.baseUrl

    // Persist to DB
    try {
      await prisma.lLMSettings.upsert({
        where: { id: 'default' },
        update: {
          provider: this.config.provider,
          model: this.config.model,
          apiKey: this.config.apiKey,
          baseUrl: this.config.baseUrl,
        },
        create: {
          id: 'default',
          provider: this.config.provider,
          model: this.config.model,
          apiKey: this.config.apiKey,
          baseUrl: this.config.baseUrl,
        },
      })
      logger.info('LLM config persisted to database')
    } catch (e) {
      logger.error('Failed to persist LLM config to DB: ' + String(e))
    }

    // Sync to process.env
    this.syncToEnv()

    return {
      provider: this.config.provider,
      model: this.config.model,
      baseUrl: this.config.baseUrl,
      hasApiKey: !!this.config.apiKey,
      apiKeyMasked: this.maskApiKey(this.config.apiKey),
    }
  }

  /** Test the config — optionally with a temporary override */
  async testConfig(override?: { provider?: string; model?: string; apiKey?: string; baseUrl?: string }): Promise<{ success: boolean; error?: string; model?: string; provider?: string }> {
    const testProvider = override?.provider || this.config.provider
    const testModel = override?.model || this.config.model
    const testApiKey = override?.apiKey || this.config.apiKey
    const testBaseUrl = override?.baseUrl || this.config.baseUrl

    if (testProvider === 'mock') return { success: true, model: 'mock-model', provider: 'mock' }
    try {
      const response = await fetch(testBaseUrl + '/models', {
        headers: { Authorization: 'Bearer ' + testApiKey },
      })
      if (!response.ok) return { success: false, error: 'API returned ' + response.status, provider: testProvider }
      return { success: true, model: testModel, provider: testProvider }
    } catch (e: any) {
      return { success: false, error: e.message, provider: testProvider }
    }
  }
}

export const llmConfigStore = new LLMConfigStore()
