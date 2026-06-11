import { prisma, PrismaTransaction } from '../lib/prisma'

export class ChapterCompositionRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterComposition.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterComposition.update({ where: { id }, data })
  }

  async findFirstByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterComposition.findFirst({
      where: { projectId, chapterNo },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterComposition.findUnique({ where: { id } })
  }
}

export const chapterCompositionRepository = new ChapterCompositionRepository()
