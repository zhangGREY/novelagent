import { prisma } from '../lib/prisma'
import type { LLMSettingsDto, LLMSettingsTestInput, LLMSettingsTestResult, UpdateLLMSettingsInput } from '@novel-agent/shared'

export interface LLMConfig {
  provider: string   // 'mock' | 'openai'
  model: string
  apiKey: string
  baseUrl: string
}

const DEFAULT_SETTINGS_ID = 'default'

function maskApiKey(apiKey: string) {
  if (!apiKey) return undefined
  return apiKey.length > 8 ? '****' + apiKey.slice(-4) : '****'
}

class LLMConfigStore {
  private config: LLMConfig
  private loaded = false
  private ensurePromise: Promise<void> | null = null

  constructor() {
    this.config = {
      provider: process.env.LLM_PROVIDER || 'mock',
      model: process.env.LLM_MODEL || 'mock-model',
      apiKey: process.env.OPENAI_API_KEY || '',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    }
  }

  private async ensureTable() {
    await prisma.$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS LLMSettings (id TEXT PRIMARY KEY NOT NULL DEFAULT 'default', provider TEXT NOT NULL DEFAULT 'mock', model TEXT NOT NULL DEFAULT 'mock-model', apiKey TEXT NOT NULL DEFAULT '', baseUrl TEXT NOT NULL DEFAULT 'https://api.openai.com/v1', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    )
  }

  private applyEnv(config: LLMConfig) {
    process.env.LLM_PROVIDER = config.provider
    process.env.LLM_MODEL = config.model
    process.env.OPENAI_API_KEY = config.apiKey
    process.env.OPENAI_BASE_URL = config.baseUrl
  }

  private async ensureLoaded() {
    if (this.loaded) return
    if (this.ensurePromise) return this.ensurePromise
    this.ensurePromise = (async () => {
      await this.ensureTable()
      const rows = await prisma.$queryRawUnsafe<any[]>('SELECT * FROM LLMSettings WHERE id = ?', DEFAULT_SETTINGS_ID)
      const row = rows[0]
      if (row) {
        this.config = {
          provider: row.provider,
          model: row.model,
          apiKey: row.apiKey,
          baseUrl: row.baseUrl,
        }
      } else {
        await prisma.$executeRawUnsafe(
          'INSERT INTO LLMSettings (id, provider, model, apiKey, baseUrl, updatedAt) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)',
          DEFAULT_SETTINGS_ID,
          this.config.provider,
          this.config.model,
          this.config.apiKey,
          this.config.baseUrl
        )
      }
      this.applyEnv(this.config)
      this.loaded = true
      this.ensurePromise = null
    })()
    return this.ensurePromise
  }

  getConfig(): LLMConfig {
    return { ...this.config }
  }

  async getSettings(): Promise<LLMSettingsDto> {
    await this.ensureLoaded()
    return this.toDto(this.config)
  }

  async getActiveConfig(): Promise<LLMConfig> {
    await this.ensureLoaded()
    return this.getConfig()
  }

  private normalize(partial: UpdateLLMSettingsInput, base: LLMConfig) {
    const next = { ...base }
    if (partial.provider !== undefined) next.provider = partial.provider.trim() || base.provider
    if (partial.model !== undefined) next.model = partial.model.trim() || base.model
    if (partial.baseUrl !== undefined) next.baseUrl = partial.baseUrl.trim().replace(/\/+$/, '') || base.baseUrl
    if (partial.apiKey !== undefined && partial.apiKey.trim() && !partial.apiKey.startsWith('****')) next.apiKey = partial.apiKey.trim()
    return next
  }

  private toDto(config: LLMConfig, updatedAt?: Date): LLMSettingsDto {
    return {
      provider: config.provider,
      model: config.model,
      baseUrl: config.baseUrl,
      hasApiKey: !!config.apiKey,
      apiKeyMasked: maskApiKey(config.apiKey),
      updatedAt: updatedAt?.toISOString(),
    }
  }

  async setConfig(partial: UpdateLLMSettingsInput): Promise<LLMSettingsDto> {
    await this.ensureLoaded()
    const next = this.normalize(partial, this.config)
    await prisma.$executeRawUnsafe(
      'INSERT INTO LLMSettings (id, provider, model, apiKey, baseUrl, updatedAt) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET provider = excluded.provider, model = excluded.model, apiKey = excluded.apiKey, baseUrl = excluded.baseUrl, updatedAt = CURRENT_TIMESTAMP',
      DEFAULT_SETTINGS_ID,
      next.provider,
      next.model,
      next.apiKey,
      next.baseUrl
    )
    const rows = await prisma.$queryRawUnsafe<any[]>('SELECT * FROM LLMSettings WHERE id = ?', DEFAULT_SETTINGS_ID)
    const row = rows[0]
    this.config = { provider: row.provider, model: row.model, apiKey: row.apiKey, baseUrl: row.baseUrl }
    this.applyEnv(this.config)
    return this.toDto(this.config, row.updatedAt ? new Date(row.updatedAt) : undefined)
  }

  /** Test the current config by making a simple API call */
  async testConfig(input?: LLMSettingsTestInput): Promise<LLMSettingsTestResult> {
    await this.ensureLoaded()
    const testConfig = input ? this.normalize(input, this.config) : this.config
    if (testConfig.provider === 'mock') return { success: true, model: testConfig.model || 'mock-model', provider: 'mock' }
    if (!testConfig.apiKey) return { success: false, error: 'API Key is required for openai provider', model: testConfig.model, provider: testConfig.provider }
    try {
      const response = await fetch(testConfig.baseUrl + '/models', {
        headers: { Authorization: 'Bearer ' + testConfig.apiKey },
      })
      if (!response.ok) return { success: false, error: 'API returned ' + response.status }
      await response.json()
      return { success: true, model: testConfig.model, provider: testConfig.provider }
    } catch (e: any) {
      return { success: false, error: e.message, model: testConfig.model, provider: testConfig.provider }
    }
  }
}

export const llmConfigStore = new LLMConfigStore()
