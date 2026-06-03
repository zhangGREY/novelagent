import { prisma } from '../lib/prisma'

export class ForeshadowingRepository {
  async findOpenByProject(projectId: string) {
    return prisma.foreshadowingItem.findMany({
      where: { projectId, status: 'OPEN' },
      orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
    })
  }

  async findByProject(projectId: string, filters?: { status?: string }) {
    const where: any = { projectId }
    if (filters?.status) where.status = filters.status
    return prisma.foreshadowingItem.findMany({
      where,
      orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
    })
  }

  async findByChapter(projectId: string, chapterNo: number) {
    return prisma.foreshadowingItem.findMany({
      where: { projectId, createdChapterNo: chapterNo },
    })
  }

  async createMany(projectId: string, chapterNo: number, items: any[]) {
    const created = []
    for (const item of items) {
      created.push(await prisma.foreshadowingItem.create({
        data: { projectId, createdChapterNo: chapterNo, ...item },
      }))
    }
    return created
  }

  async markResolved(id: string, resolvedChapterNo: number) {
    return prisma.foreshadowingItem.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedChapterNo },
    })
  }
}

export const foreshadowingRepository = new ForeshadowingRepository()