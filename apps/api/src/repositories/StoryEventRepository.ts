import { prisma, PrismaTransaction } from '../lib/prisma'

export class StoryEventRepository {
  async findByProject(projectId: string, filters?: { chapterNo?: number; eventType?: string; minImportance?: number }, tx?: PrismaTransaction) {
    const where: any = { projectId }
    if (filters?.chapterNo !== undefined) where.chapterNo = filters.chapterNo
    if (filters?.eventType) where.eventType = filters.eventType
    if (filters?.minImportance !== undefined) where.importance = { gte: filters.minImportance }
    return (tx ?? prisma).storyEvent.findMany({ where, orderBy: { chapterNo: 'asc' } })
  }

  async findImportantByProject(projectId: string, minImportance = 3, limit = 20, tx?: PrismaTransaction) {
    return (tx ?? prisma).storyEvent.findMany({
      where: { projectId, importance: { gte: minImportance } },
      orderBy: [{ importance: 'desc' }, { chapterNo: 'asc' }],
      take: limit,
    })
  }

  async findByChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).storyEvent.findMany({ where: { projectId, chapterNo } })
  }

  async countByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).storyEvent.count({ where: { projectId } })
  }

  async markResolved(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).storyEvent.update({
      where: { id },
      data: { isResolved: true },
    })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).storyEvent.findUnique({ where: { id } })
  }

  async createMany(projectId: string, chapterNo: number, events: any[], tx?: PrismaTransaction) {
    const client = tx ?? prisma
    const created = []
    for (const event of events) {
      created.push(await client.storyEvent.create({
        data: { projectId, chapterNo, ...event },
      }))
    }
    return created
  }
}

export const storyEventRepository = new StoryEventRepository()