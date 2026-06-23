import { prisma, PrismaTransaction } from '../lib/prisma'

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
    qualityRunId?: string
    qualityStepId?: string
    inputTokens?: number
    outputTokens?: number
    retryCount?: number
    errorCategory?: string
  }, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.create({ data: input })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findByProjectIdFiltered(projectId: string, filters: { stage?: string; stageIn?: string[] }, limit?: number, tx?: PrismaTransaction) {
    const where: any = { projectId }
    if (filters.stage) where.stage = filters.stage
    if (filters.stageIn) where.stage = { in: filters.stageIn }
    return (tx ?? prisma).aiGenerationLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...(limit ? { take: limit } : {}),
    })
  }

  async findByProjectIdAndStage(projectId: string, stage: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.findMany({
      where: { projectId, stage },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findRecentByProject(projectId: string, take = 5, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take,
    })
  }

  async findPolishedReviewLogs(projectId: string, take = 20, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.findMany({
      where: {
        projectId,
        stage: { in: ['review_polished', 'review_polished_v25'] },
        success: true,
      },
      orderBy: { createdAt: 'desc' },
      take,
    })
  }
}

export const aiLogRepository = new AiGenerationLogRepository()
