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
  }, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.create({ data: input })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).aiGenerationLog.findMany({
      where: { projectId },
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