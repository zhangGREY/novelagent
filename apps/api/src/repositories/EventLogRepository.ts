import { prisma } from '../lib/prisma'

export class EventLogRepository {
  async create(data: any) {
    const d = { ...data }
    if (d.participants && typeof d.participants !== 'string') d.participants = JSON.stringify(d.participants)
    if (d.relatedCharacters && typeof d.relatedCharacters !== 'string') d.relatedCharacters = JSON.stringify(d.relatedCharacters)
    if (d.relatedLocations && typeof d.relatedLocations !== 'string') d.relatedLocations = JSON.stringify(d.relatedLocations)
    if (d.relatedFactions && typeof d.relatedFactions !== 'string') d.relatedFactions = JSON.stringify(d.relatedFactions)
    if (d.relatedForeshadowing && typeof d.relatedForeshadowing !== 'string') d.relatedForeshadowing = JSON.stringify(d.relatedForeshadowing)
    return prisma.eventLog.create({ data: d })
  }

  async createMany(events: any[]) {
    const created = []
    for (const e of events) created.push(await this.create(e))
    return created
  }

  async findMany(query: { projectId: string; chapterNo?: number; eventType?: string; minImportance?: number; characterName?: string; limit?: number }) {
    const where: any = { projectId: query.projectId }
    if (query.chapterNo !== undefined) where.chapterNo = query.chapterNo
    if (query.eventType) where.eventType = query.eventType
    if (query.minImportance !== undefined) where.importance = { gte: query.minImportance }
    if (query.characterName) where.relatedCharacters = { contains: query.characterName }
    return prisma.eventLog.findMany({ where, orderBy: [{ chapterNo: 'asc' }, { createdAt: 'asc' }], take: query.limit || 50 })
  }

  async findById(id: string) {
    return prisma.eventLog.findUnique({ where: { id } })
  }
}

export const eventLogRepository = new EventLogRepository()
