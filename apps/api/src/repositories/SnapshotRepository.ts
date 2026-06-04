import { prisma } from '../lib/prisma'

export class SnapshotRepository {
  async create(data: any) {
    const d = { ...data }
    if (d.stateData && typeof d.stateData !== 'string') d.stateData = JSON.stringify(d.stateData)
    if (d.includedEvents && typeof d.includedEvents !== 'string') d.includedEvents = JSON.stringify(d.includedEvents)
    if (d.includedChapters && typeof d.includedChapters !== 'string') d.includedChapters = JSON.stringify(d.includedChapters)
    return prisma.stateSnapshot.create({ data: d })
  }

  async findMany(projectId: string) {
    return prisma.stateSnapshot.findMany({ where: { projectId }, orderBy: { chapterNo: 'asc' } })
  }

  async findById(id: string) {
    return prisma.stateSnapshot.findUnique({ where: { id } })
  }

  async findLatestBeforeChapter(projectId: string, chapterNo: number) {
    return prisma.stateSnapshot.findFirst({ where: { projectId, chapterNo: { lt: chapterNo } }, orderBy: { chapterNo: 'desc' } })
  }
}

export const snapshotRepository = new SnapshotRepository()
