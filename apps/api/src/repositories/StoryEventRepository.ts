import { prisma } from '../lib/prisma'

export class StoryEventRepository {
  async findByProject(projectId: string, filters?: { chapterNo?: number; eventType?: string; minImportance?: number }) {
    const where: any = { projectId }
    if (filters?.chapterNo !== undefined) where.chapterNo = filters.chapterNo
    if (filters?.eventType) where.eventType = filters.eventType
    if (filters?.minImportance !== undefined) where.importance = { gte: filters.minImportance }
    return prisma.storyEvent.findMany({ where, orderBy: { chapterNo: 'asc' } })
  }

  async findImportantByProject(projectId: string, minImportance = 3, limit = 20) {
    return prisma.storyEvent.findMany({
      where: { projectId, importance: { gte: minImportance } },
      orderBy: [{ importance: 'desc' }, { chapterNo: 'asc' }],
      take: limit,
    })
  }

  async findByChapter(projectId: string, chapterNo: number) {
    return prisma.storyEvent.findMany({ where: { projectId, chapterNo } })
  }

  async createMany(projectId: string, chapterNo: number, events: any[]) {
    const created = []
    for (const event of events) {
      created.push(await prisma.storyEvent.create({
        data: { projectId, chapterNo, ...event },
      }))
    }
    return created
  }
}

export const storyEventRepository = new StoryEventRepository()