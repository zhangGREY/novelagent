import { prisma, PrismaTransaction } from '../lib/prisma'

export class GenreRuleRepository {
  async upsert(id: string, createData: any, updateData: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).genreRule.upsert({
      where: { id },
      create: { id, ...createData },
      update: updateData,
    })
  }

  async count(query?: { isActive?: boolean; genre?: string; ruleType?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).genreRule.count({
      where: {
        isActive: query?.isActive,
        genre: query?.genre,
        ruleType: query?.ruleType,
      },
    })
  }

  async findMany(query?: { isActive?: boolean; genre?: string; ruleType?: string; includeInactive?: boolean }, tx?: PrismaTransaction) {
    return (tx ?? prisma).genreRule.findMany({
      where: {
        isActive: query?.includeInactive ? undefined : (query?.isActive ?? true),
        genre: query?.genre,
        ruleType: query?.ruleType,
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).genreRule.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).genreRule.update({ where: { id }, data })
  }

  async findRulesForStage(input: { genre: string; stage: 'outline' | 'chapter' | 'review' | 'polish' }, tx?: PrismaTransaction) {
    const stageTypes: Record<string, string[]> = {
      outline: ['OPENING', 'PLOT', 'CHARACTER', 'POWER_SYSTEM'],
      chapter: ['RHYTHM', 'CONFLICT', 'COOL_POINT', 'HOOK', 'POWER_SYSTEM'],
      review: ['RHYTHM', 'CONFLICT', 'COOL_POINT', 'HOOK', 'CHARACTER'],
      polish: ['COOL_POINT', 'HOOK', 'RHYTHM'],
    }
    return (tx ?? prisma).genreRule.findMany({
      where: {
        isActive: true,
        ruleType: { in: stageTypes[input.stage] || [] },
        OR: [{ genre: input.genre }, { genre: '通用' }],
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: 10,
    })
  }
}

export const genreRuleRepository = new GenreRuleRepository()
