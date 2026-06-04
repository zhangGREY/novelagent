import { prisma } from '../lib/prisma'

export class LiveStateCacheRepository {
  async create(data: any) {
    const d = { ...data }
    if (d.cacheData && typeof d.cacheData !== 'string') d.cacheData = JSON.stringify(d.cacheData)
    return prisma.liveStateCache.create({ data: d })
  }

  async findByProjectId(projectId: string) {
    return prisma.liveStateCache.findUnique({ where: { projectId } })
  }

  async upsert(projectId: string, data: any) {
    const d = { ...data }
    if (d.cacheData && typeof d.cacheData !== 'string') d.cacheData = JSON.stringify(d.cacheData)
    return prisma.liveStateCache.upsert({
      where: { projectId },
      create: { projectId, ...d },
      update: d,
    })
  }

  async update(id: string, data: any) {
    const d = { ...data }
    if (d.cacheData && typeof d.cacheData !== 'string') d.cacheData = JSON.stringify(d.cacheData)
    return prisma.liveStateCache.update({ where: { id }, data: d })
  }
}

export const liveStateCacheRepository = new LiveStateCacheRepository()
