import { prisma, PrismaTransaction } from '../lib/prisma'

export class SnapshotRepository {
  async create(data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.stateData && typeof d.stateData !== 'string') d.stateData = JSON.stringify(d.stateData)
    if (d.includedEvents && typeof d.includedEvents !== 'string') d.includedEvents = JSON.stringify(d.includedEvents)
    if (d.includedChapters && typeof d.includedChapters !== 'string') d.includedChapters = JSON.stringify(d.includedChapters)
    return (tx ?? prisma).stateSnapshot.create({ data: d })
  }

  async findMany(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).stateSnapshot.findMany({ where: { projectId }, orderBy: { chapterNo: 'asc' } })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).stateSnapshot.findUnique({ where: { id } })
  }

  async findLatestBeforeChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).stateSnapshot.findFirst({ where: { projectId, chapterNo: { lt: chapterNo } }, orderBy: { chapterNo: 'desc' } })
  }

  async countByProject(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).stateSnapshot.count({ where: { projectId } })
  }

  async findLatestByProject(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).stateSnapshot.findFirst({ where: { projectId }, orderBy: { chapterNo: 'desc' } })
  }
}

export const snapshotRepository = new SnapshotRepository()
