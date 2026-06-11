import { prisma, PrismaTransaction } from '../lib/prisma'

export class LiveStateCacheRepository {
  async create(data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.cacheData && typeof d.cacheData !== 'string') d.cacheData = JSON.stringify(d.cacheData)
    return (tx ?? prisma).liveStateCache.create({ data: d })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).liveStateCache.findUnique({ where: { projectId } })
  }

  async upsert(projectId: string, data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.cacheData && typeof d.cacheData !== 'string') d.cacheData = JSON.stringify(d.cacheData)
    return (tx ?? prisma).liveStateCache.upsert({
      where: { projectId },
      create: { projectId, ...d },
      update: d,
    })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.cacheData && typeof d.cacheData !== 'string') d.cacheData = JSON.stringify(d.cacheData)
    return (tx ?? prisma).liveStateCache.update({ where: { id }, data: d })
  }
}

export const liveStateCacheRepository = new LiveStateCacheRepository()
