import { FastifyInstance } from 'fastify'
import { llmConfigStore } from '../services/LLMConfigStore'
import type { LLMSettingsTestInput, UpdateLLMSettingsInput } from '@novel-agent/shared'

export async function llmSettingsRoutes(server: FastifyInstance) {
  server.get('/llm-settings', async () => {
    const config = await llmConfigStore.getSettings()
    return { success: true, data: config }
  })

  server.put('/llm-settings', async (request) => {
    const body = request.body as UpdateLLMSettingsInput
    const config = await llmConfigStore.setConfig(body)
    return { success: true, data: config }
  })

  server.post('/llm-settings/test', async (request) => {
    const body = request.body as LLMSettingsTestInput | undefined
    const result = await llmConfigStore.testConfig(body)
    return { success: true, data: result }
  })
}
