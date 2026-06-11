import { prisma, PrismaTransaction } from '../lib/prisma'

export class ChapterSummaryRepository {
  async findByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterSummary.findUnique({
      where: { projectId_chapterNo: { projectId, chapterNo } },
    })
  }

  async findRecentByProject(projectId: string, beforeChapterNo: number, limit = 3, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterSummary.findMany({
      where: { projectId, chapterNo: { lt: beforeChapterNo } },
      orderBy: { chapterNo: 'desc' },
      take: limit,
    })
  }

  async findByProject(projectId: string, options?: { orderBy?: 'asc' | 'desc'; take?: number }, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterSummary.findMany({
      where: { projectId },
      orderBy: { chapterNo: options?.orderBy ?? 'asc' },
      ...(options?.take ? { take: options.take } : {}),
    })
  }

  async upsert(projectId: string, chapterNo: number, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterSummary.upsert({
      where: { projectId_chapterNo: { projectId, chapterNo } },
      create: { projectId, chapterNo, ...data },
      update: { ...data },
    })
  }

  async countByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterSummary.count({ where: { projectId, chapterNo } })
  }
}

export const chapterSummaryRepository = new ChapterSummaryRepository()