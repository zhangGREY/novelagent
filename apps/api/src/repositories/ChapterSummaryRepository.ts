import { prisma } from '../lib/prisma'

export class ChapterSummaryRepository {
  async findByProjectAndChapter(projectId: string, chapterNo: number) {
    return prisma.chapterSummary.findUnique({
      where: { projectId_chapterNo: { projectId, chapterNo } },
    })
  }

  async findRecentByProject(projectId: string, beforeChapterNo: number, limit = 3) {
    return prisma.chapterSummary.findMany({
      where: { projectId, chapterNo: { lt: beforeChapterNo } },
      orderBy: { chapterNo: 'desc' },
      take: limit,
    })
  }

  async findByProject(projectId: string) {
    return prisma.chapterSummary.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'asc' },
    })
  }

  async upsert(projectId: string, chapterNo: number, data: any) {
    return prisma.chapterSummary.upsert({
      where: { projectId_chapterNo: { projectId, chapterNo } },
      create: { projectId, chapterNo, ...data },
      update: { ...data },
    })
  }
}

export const chapterSummaryRepository = new ChapterSummaryRepository()