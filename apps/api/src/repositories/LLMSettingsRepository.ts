import { prisma, PrismaTransaction } from '../lib/prisma'

export class LLMSettingsRepository {
  async ensureTable(tx?: PrismaTransaction) {
    await (tx ?? prisma).$executeRawUnsafe(
      "CREATE TABLE IF NOT EXISTS LLMSettings (id TEXT PRIMARY KEY NOT NULL DEFAULT 'default', provider TEXT NOT NULL DEFAULT 'mock', model TEXT NOT NULL DEFAULT 'mock-model', apiKey TEXT NOT NULL DEFAULT '', baseUrl TEXT NOT NULL DEFAULT 'https://api.openai.com/v1', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    )
  }

  async findById(id: string, tx?: PrismaTransaction) {
    const client = tx ?? prisma
    const rows = await client.$queryRawUnsafe<any[]>('SELECT * FROM LLMSettings WHERE id = ?', id)
    return rows[0] || null
  }

  async upsert(id: string, provider: string, model: string, apiKey: string, baseUrl: string, tx?: PrismaTransaction) {
    const client = tx ?? prisma
    await client.$executeRawUnsafe(
      'INSERT INTO LLMSettings (id, provider, model, apiKey, baseUrl, updatedAt) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET provider = excluded.provider, model = excluded.model, apiKey = excluded.apiKey, baseUrl = excluded.baseUrl, updatedAt = CURRENT_TIMESTAMP',
      id,
      provider,
      model,
      apiKey,
      baseUrl
    )
    const rows = await client.$queryRawUnsafe<any[]>('SELECT * FROM LLMSettings WHERE id = ?', id)
    return rows[0]
  }
}

export const llmSettingsRepository = new LLMSettingsRepository()
