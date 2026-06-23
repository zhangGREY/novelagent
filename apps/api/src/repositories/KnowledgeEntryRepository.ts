import { prisma, PrismaTransaction } from '../lib/prisma'

export class KnowledgeEntryRepository {
  async upsert(id: string, createData: any, updateData: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.upsert({
      where: { id },
      create: { id, ...createData },
      update: updateData,
    })
  }

  async count(query?: { isActive?: boolean; projectId?: string; scope?: string; category?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.count({
      where: {
        isActive: query?.isActive,
        projectId: query?.projectId,
        scope: query?.scope,
        category: query?.category,
      },
    })
  }

  async findMany(query?: { isActive?: boolean; projectId?: string; scope?: string; category?: string; includeInactive?: boolean }, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.findMany({
      where: {
        isActive: query?.includeInactive ? undefined : (query?.isActive ?? true),
        projectId: query?.projectId,
        scope: query?.scope,
        category: query?.category,
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.update({ where: { id }, data })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.findUnique({ where: { id } })
  }

  async deactivate(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).knowledgeEntry.update({ where: { id }, data: { isActive: false } })
  }

  async findForGeneration(input: { projectId: string; genre: string; category?: string; tags?: string[]; limit?: number }, tx?: PrismaTransaction) {
    const rows = await (tx ?? prisma).knowledgeEntry.findMany({
      where: {
        isActive: true,
        category: input.category,
        OR: [{ scope: 'system' }, { scope: 'genre' }, { scope: 'project', projectId: input.projectId }],
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: Math.max(input.limit || 8, 20),
    })
    if (!input.tags?.length) return rows.slice(0, input.limit || 8)
    return rows
      .filter(row => {
        const text = row.title + row.content + (row.tags || '')
        const lower = text.toLowerCase()
        return input.tags!.some(tag => lower.includes(tag.toLowerCase()))
      })
      .slice(0, input.limit || 8)
  }
}

export const knowledgeEntryRepository = new KnowledgeEntryRepository()
