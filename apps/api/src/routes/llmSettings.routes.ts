import { FastifyInstance } from 'fastify'
import { llmConfigStore } from '../services/LLMConfigStore'

export async function llmSettingsRoutes(server: FastifyInstance) {
  server.get('/llm-settings', async () => {
    const config = llmConfigStore.getConfig()
    // Mask API key for security: show only last 4 chars
    const maskedApiKey = config.apiKey.length > 8
      ? '****' + config.apiKey.slice(-4)
      : '****'
    return { success: true, data: { ...config, apiKey: maskedApiKey } }
  })

  server.put('/llm-settings', async (request) => {
    const body = request.body as { provider?: string; model?: string; apiKey?: string; baseUrl?: string }
    // If apiKey is the masked value (starts with ****), don't update it
    const update = { ...body }
    if (update.apiKey && update.apiKey.startsWith('****')) {
      delete update.apiKey
    }
    const config = llmConfigStore.setConfig(update)
    const maskedApiKey = config.apiKey.length > 8
      ? '****' + config.apiKey.slice(-4)
      : '****'
    return { success: true, data: { ...config, apiKey: maskedApiKey } }
  })

  server.post('/llm-settings/test', async () => {
    const result = await llmConfigStore.testConfig()
    return { success: true, data: result }
  })
}
