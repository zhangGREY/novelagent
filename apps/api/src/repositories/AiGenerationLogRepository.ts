import { prisma } from '../lib/prisma'

export class AiGenerationLogRepository {
  async create(input: {
    projectId?: string
    stage: string
    prompt: string
    rawResponse?: string
    parsedResult?: string
    modelName?: string
    provider?: string
    success: boolean
    errorMessage?: string
    durationMs?: number
  }) {
    return prisma.aiGenerationLog.create({ data: input })
  }

  async findByProjectId(projectId: string) {
    return prisma.aiGenerationLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    })
  }
}

export const aiLogRepository = new AiGenerationLogRepository()