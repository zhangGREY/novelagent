import { prisma } from '../lib/prisma'

export class ChapterRepository {
  async create(data: any) {
    return prisma.novelChapter.create({ data })
  }

  async findByProjectId(projectId: string) {
    return prisma.novelChapter.findMany({ where: { projectId }, orderBy: { chapterNo: 'asc' } })
  }

  async findByProjectAndNo(projectId: string, chapterNo: number) {
    return prisma.novelChapter.findUnique({ where: { projectId_chapterNo: { projectId, chapterNo } } })
  }

  async update(projectId: string, chapterNo: number, data: any) {
    return prisma.novelChapter.update({ where: { projectId_chapterNo: { projectId, chapterNo } }, data })
  }
}

export const chapterRepository = new ChapterRepository()