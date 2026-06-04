import { prisma } from '../lib/prisma'

export class ChapterVersionRepository {
  async create(data: any) {
    return prisma.chapterVersion.create({ data })
  }

  async findMany(projectId: string, chapterNo?: number) {
    const where: any = { projectId }
    if (chapterNo !== undefined) where.chapterNo = chapterNo
    return prisma.chapterVersion.findMany({ where, orderBy: { versionNo: 'desc' } })
  }

  async findById(id: string) {
    return prisma.chapterVersion.findUnique({ where: { id } })
  }

  async findMaxVersionNo(chapterId: string) {
    const result = await prisma.chapterVersion.findFirst({ where: { chapterId }, orderBy: { versionNo: 'desc' }, select: { versionNo: true } })
    return result?.versionNo || 0
  }
}

export const chapterVersionRepository = new ChapterVersionRepository()
