import { prisma, PrismaTransaction } from '../lib/prisma'

export class WritingTemplateRepository {
  async upsert(id: string, createData: any, updateData: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).writingTemplate.upsert({
      where: { id },
      create: { id, ...createData },
      update: updateData,
    })
  }

  async count(query?: { isActive?: boolean; genre?: string; templateType?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).writingTemplate.count({
      where: {
        isActive: query?.isActive,
        genre: query?.genre,
        templateType: query?.templateType,
      },
    })
  }

  async findMany(query?: { isActive?: boolean; genre?: string; templateType?: string; includeInactive?: boolean }, tx?: PrismaTransaction) {
    return (tx ?? prisma).writingTemplate.findMany({
      where: {
        isActive: query?.includeInactive ? undefined : (query?.isActive ?? true),
        genre: query?.genre,
        templateType: query?.templateType,
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).writingTemplate.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).writingTemplate.update({ where: { id }, data })
  }

  async findTemplatesForChapter(input: { projectId: string; genre: string; chapterNo: number; outlineText: string; activeConflicts?: any[]; activeForeshadowing?: any[]; limit?: number }, tx?: PrismaTransaction) {
    return (tx ?? prisma).writingTemplate.findMany({
      where: {
        isActive: true,
        OR: [{ genre: input.genre }, { genre: '通用' }, { genre: null }],
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: 30,
    })
  }
}

export const writingTemplateRepository = new WritingTemplateRepository()
