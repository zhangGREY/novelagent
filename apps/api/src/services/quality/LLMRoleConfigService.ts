import { QUALITY_MODEL_ROLES, QualityModelRole } from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { llmConfigStore } from '../LLMConfigStore'
import { AppError, ErrorCode } from '../../utils/errors'

export interface ResolvedRoleConfig {
  role: QualityModelRole
  provider: string
  model: string
  temperature?: number
  maxTokens?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  inherited: boolean
}

export class LLMRoleConfigService {
  async resolve(role: QualityModelRole): Promise<ResolvedRoleConfig> {
    const [defaults, configured] = await Promise.all([
      llmConfigStore.getActiveConfig(),
      prisma.lLMRoleConfig.findUnique({ where: { role } }),
    ])
    return {
      role,
      provider: configured?.provider || defaults.provider,
      model: configured?.model || defaults.model,
      temperature: configured?.temperature ?? undefined,
      maxTokens: configured?.maxTokens ?? undefined,
      inputPricePerMillion: configured?.inputPricePerMillion ?? undefined,
      outputPricePerMillion: configured?.outputPricePerMillion ?? undefined,
      inherited: !configured || (!configured.provider && !configured.model),
    }
  }

  async list() {
    return Promise.all(QUALITY_MODEL_ROLES.map((role) => this.resolve(role)))
  }

  async update(input: Array<{
    role: QualityModelRole
    provider?: string | null
    model?: string | null
    temperature?: number | null
    maxTokens?: number | null
    inputPricePerMillion?: number | null
    outputPricePerMillion?: number | null
    isActive?: boolean
  }>) {
    for (const item of input) {
      if (!QUALITY_MODEL_ROLES.includes(item.role)) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, `Unknown LLM role: ${item.role}`, 400)
      }
      await prisma.lLMRoleConfig.upsert({
        where: { role: item.role },
        update: item,
        create: { ...item, role: item.role },
      })
    }
    return this.list()
  }
}

export const llmRoleConfigService = new LLMRoleConfigService()
