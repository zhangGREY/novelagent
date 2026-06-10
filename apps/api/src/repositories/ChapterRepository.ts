import { prisma } from '../lib/prisma'

const CHAPTER_LIST_SELECT = {
  id: true,
  chapterNo: true,
  title: true,
  status: true,
  wordCount: true,
  createdAt: true,
} as const

export class ChapterRepository {
  async create(data: any) {
    return prisma.novelChapter.create({ data })
  }

  async findByProjectId(projectId: string, options?: { skip?: number; take?: number; select?: boolean }) {
    return prisma.novelChapter.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'asc' },
      ...(options?.select ? { select: CHAPTER_LIST_SELECT } : {}),
      ...(options?.skip !== undefined ? { skip: options.skip } : {}),
      ...(options?.take !== undefined ? { take: options.take } : {}),
    })
  }

  async countByProjectId(projectId: string) {
    return prisma.novelChapter.count({ where: { projectId } })
  }

  async findByProjectAndNo(projectId: string, chapterNo: number) {
    return prisma.novelChapter.findUnique({ where: { projectId_chapterNo: { projectId, chapterNo } } })
  }

  async update(projectId: string, chapterNo: number, data: any) {
    return prisma.novelChapter.update({ where: { projectId_chapterNo: { projectId, chapterNo } }, data })
  }
}

export const chapterRepository = new ChapterRepository()