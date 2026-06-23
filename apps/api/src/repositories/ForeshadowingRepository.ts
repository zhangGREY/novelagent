import { prisma, PrismaTransaction } from '../lib/prisma'

export class ForeshadowingRepository {
  async findOpenByProject(projectId: string, take?: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).foreshadowingItem.findMany({
      where: { projectId, status: 'OPEN' },
      orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
      ...(take ? { take } : {}),
    })
  }

  async findByProject(projectId: string, filters?: { status?: string }, tx?: PrismaTransaction) {
    const where: any = { projectId }
    if (filters?.status) where.status = filters.status
    return (tx ?? prisma).foreshadowingItem.findMany({
      where,
      orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
    })
  }

  async findByChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).foreshadowingItem.findMany({
      where: { projectId, createdChapterNo: chapterNo },
    })
  }

  async createMany(projectId: string, chapterNo: number, items: any[], tx?: PrismaTransaction) {
    const client = tx ?? prisma
    const created = []
    for (const item of items) {
      created.push(await client.foreshadowingItem.create({
        data: { projectId, createdChapterNo: chapterNo, ...item },
      }))
    }
    return created
  }

  async markResolved(id: string, resolvedChapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).foreshadowingItem.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedChapterNo },
    })
  }

  async updateStatus(id: string, status: string, resolvedChapterNo?: number, tx?: PrismaTransaction) {
    const data: any = { status }
    if (resolvedChapterNo !== undefined) data.resolvedChapterNo = resolvedChapterNo
    return (tx ?? prisma).foreshadowingItem.update({
      where: { id },
      data,
    })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).foreshadowingItem.findUnique({ where: { id } })
  }
}

export const foreshadowingRepository = new ForeshadowingRepository()