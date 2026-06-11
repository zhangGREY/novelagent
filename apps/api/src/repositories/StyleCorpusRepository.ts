import { prisma, PrismaTransaction } from '../lib/prisma'

export class StyleCorpusRepository {
  async upsert(id: string, createData: any, updateData: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).styleCorpus.upsert({
      where: { id },
      create: { id, ...createData },
      update: updateData,
    })
  }

  async count(query?: { isActive?: boolean; projectId?: string; genre?: string; styleName?: string; contentType?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).styleCorpus.count({
      where: {
        isActive: query?.isActive,
        projectId: query?.projectId,
        genre: query?.genre,
        styleName: query?.styleName,
        contentType: query?.contentType,
      },
    })
  }

  async findMany(query?: { isActive?: boolean; projectId?: string; genre?: string; styleName?: string; contentType?: string; includeInactive?: boolean }, tx?: PrismaTransaction) {
    return (tx ?? prisma).styleCorpus.findMany({
      where: {
        isActive: query?.includeInactive ? undefined : (query?.isActive ?? true),
        projectId: query?.projectId,
        genre: query?.genre,
        styleName: query?.styleName,
        contentType: query?.contentType,
      },
      orderBy: [{ updatedAt: 'desc' }],
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).styleCorpus.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).styleCorpus.update({ where: { id }, data })
  }

  async findStyleForProject(input: { projectId: string; genre: string; styleName?: string; contentType?: string; limit?: number }, tx?: PrismaTransaction) {
    return (tx ?? prisma).styleCorpus.findMany({
      where: {
        isActive: true,
        contentType: input.contentType,
        OR: [
          { projectId: input.projectId },
          { projectId: null, genre: input.genre },
          { projectId: null, genre: '通用' },
          ...(input.styleName ? [{ projectId: null, styleName: input.styleName }] : []),
        ],
      },
      orderBy: [{ updatedAt: 'desc' }],
      take: input.limit || 5,
    })
  }
}

export const styleCorpusRepository = new StyleCorpusRepository()
