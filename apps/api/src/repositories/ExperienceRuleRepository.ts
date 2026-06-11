import { prisma, PrismaTransaction } from '../lib/prisma'

export class ExperienceRuleRepository {
  async upsert(id: string, createData: any, updateData: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceRule.upsert({
      where: { id },
      create: { id, ...createData },
      update: updateData,
    })
  }

  async count(query?: { isActive?: boolean; genre?: string; applyStage?: string; ruleCategory?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceRule.count({
      where: {
        isActive: query?.isActive,
        genre: query?.genre,
        applyStage: query?.applyStage,
        ruleCategory: query?.ruleCategory,
      },
    })
  }

  async findMany(query?: { isActive?: boolean; genre?: string; applyStage?: string; ruleCategory?: string; includeInactive?: boolean }, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceRule.findMany({
      where: {
        isActive: query?.includeInactive ? undefined : (query?.isActive ?? true),
        genre: query?.genre,
        applyStage: query?.applyStage,
        ruleCategory: query?.ruleCategory,
      },
      orderBy: [{ weight: 'desc' }, { updatedAt: 'desc' }],
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceRule.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceRule.update({ where: { id }, data })
  }

  async findRulesForGeneration(input: { genre: string; stage: 'outline' | 'chapter' | 'review' | 'polish'; categories?: string[]; limit?: number }, tx?: PrismaTransaction) {
    const stageMap: Record<string, string[]> = {
      outline: ['OUTLINE', 'BEFORE_GENERATION'],
      chapter: ['BEFORE_GENERATION', 'AFTER_GENERATION'],
      review: ['AFTER_GENERATION'],
      polish: ['POLISH'],
    }
    return (tx ?? prisma).experienceRule.findMany({
      where: {
        isActive: true,
        applyStage: { in: stageMap[input.stage] || [] },
        ruleCategory: input.categories?.length ? { in: input.categories } : undefined,
        OR: [{ genre: input.genre }, { genre: '通用' }, { genre: null }],
      },
      orderBy: [{ weight: 'desc' }, { updatedAt: 'desc' }],
      take: input.limit || 10,
    })
  }
}

export const experienceRuleRepository = new ExperienceRuleRepository()
