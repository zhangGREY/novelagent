import { prisma, PrismaTransaction } from '../lib/prisma'

export class RetrievalLogRepository {
  async create(data: { projectId: string; stage: string; query: string; resultSummary?: string; resultIds?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).retrievalLog.create({ data })
  }
}

export const retrievalLogRepository = new RetrievalLogRepository()
