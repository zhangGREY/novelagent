import { FastifyInstance } from 'fastify'
import { llmConfigStore } from '../services/LLMConfigStore'
import type { LLMSettingsTestInput, UpdateLLMSettingsInput } from '@novel-agent/shared'
import type { QualityModelRole } from '@novel-agent/shared'
import { llmRoleConfigService } from '../services/quality/LLMRoleConfigService'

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

  server.get('/llm-settings/roles', async () => {
    return { success: true, data: await llmRoleConfigService.list() }
  })

  server.put('/llm-settings/roles', async (request) => {
    const body = request.body as {
      roles: Array<{
        role: QualityModelRole
        provider?: string | null
        model?: string | null
        temperature?: number | null
        maxTokens?: number | null
        inputPricePerMillion?: number | null
        outputPricePerMillion?: number | null
        isActive?: boolean
      }>
    }
    return { success: true, data: await llmRoleConfigService.update(body.roles || []) }
  })
}
