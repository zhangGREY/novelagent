import { prisma, PrismaTransaction } from '../lib/prisma'

export class ExperienceEvaluationRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceEvaluation.create({ data })
  }

  async findFirstByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceEvaluation.findFirst({
      where: { projectId, chapterNo },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findManyByProject(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).experienceEvaluation.findMany({
      where: { projectId },
      orderBy: [{ chapterNo: 'asc' }, { createdAt: 'desc' }],
    })
  }
}

export const experienceEvaluationRepository = new ExperienceEvaluationRepository()
