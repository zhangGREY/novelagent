import { prisma, PrismaTransaction } from '../lib/prisma'

export class EventLogRepository {
  async create(data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.participants && typeof d.participants !== 'string') d.participants = JSON.stringify(d.participants)
    if (d.relatedCharacters && typeof d.relatedCharacters !== 'string') d.relatedCharacters = JSON.stringify(d.relatedCharacters)
    if (d.relatedLocations && typeof d.relatedLocations !== 'string') d.relatedLocations = JSON.stringify(d.relatedLocations)
    if (d.relatedFactions && typeof d.relatedFactions !== 'string') d.relatedFactions = JSON.stringify(d.relatedFactions)
    if (d.relatedForeshadowing && typeof d.relatedForeshadowing !== 'string') d.relatedForeshadowing = JSON.stringify(d.relatedForeshadowing)
    return (tx ?? prisma).eventLog.create({ data: d })
  }

  async createMany(events: any[], tx?: PrismaTransaction) {
    const created = []
    for (const e of events) created.push(await this.create(e, tx))
    return created
  }

  async findMany(query: { projectId: string; chapterNo?: number; eventType?: string; minImportance?: number; characterName?: string; limit?: number }, tx?: PrismaTransaction) {
    const where: any = { projectId: query.projectId }
    if (query.chapterNo !== undefined) where.chapterNo = query.chapterNo
    if (query.eventType) where.eventType = query.eventType
    if (query.minImportance !== undefined) where.importance = { gte: query.minImportance }
    if (query.characterName) where.relatedCharacters = { contains: query.characterName }
    return (tx ?? prisma).eventLog.findMany({ where, orderBy: [{ chapterNo: 'asc' }, { createdAt: 'asc' }], take: query.limit || 50 })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).eventLog.findUnique({ where: { id } })
  }

  async findConflictEvents(projectId: string, take = 10, tx?: PrismaTransaction) {
    return (tx ?? prisma).eventLog.findMany({
      where: {
        projectId,
        eventType: { in: ['CONFLICT', 'CONFLICT_START', 'CONFLICT_ESCALATE', 'CONFLICT_RESOLVE'] },
      },
      orderBy: { chapterNo: 'desc' },
      take,
    })
  }
}

export const eventLogRepository = new EventLogRepository()
