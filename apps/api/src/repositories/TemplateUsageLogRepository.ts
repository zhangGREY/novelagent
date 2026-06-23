import { prisma, PrismaTransaction } from '../lib/prisma'

export class TemplateUsageLogRepository {
  async create(data: { projectId: string; chapterNo?: number; templateId: string; stage: string; effectNote?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).templateUsageLog.create({ data })
  }
}

export const templateUsageLogRepository = new TemplateUsageLogRepository()
