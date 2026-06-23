import { prisma, PrismaTransaction } from '../lib/prisma'

export class ChapterVersionRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterVersion.create({ data })
  }

  async findMany(projectId: string, chapterNo?: number, tx?: PrismaTransaction) {
    const where: any = { projectId }
    if (chapterNo !== undefined) where.chapterNo = chapterNo
    return (tx ?? prisma).chapterVersion.findMany({ where, orderBy: { versionNo: 'desc' } })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterVersion.findUnique({ where: { id } })
  }

  async findByOperationKey(operationKey: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterVersion.findUnique({ where: { operationKey } })
  }

  async findMaxVersionNo(chapterId: string, tx?: PrismaTransaction) {
    const result = await (tx ?? prisma).chapterVersion.findFirst({ where: { chapterId }, orderBy: { versionNo: 'desc' }, select: { versionNo: true } })
    return result?.versionNo || 0
  }

  async countByProject(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterVersion.count({ where: { projectId } })
  }
}

export const chapterVersionRepository = new ChapterVersionRepository()
