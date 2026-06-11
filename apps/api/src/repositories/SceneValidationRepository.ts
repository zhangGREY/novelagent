import { prisma, PrismaTransaction } from '../lib/prisma'

export class SceneValidationRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneValidation.create({ data })
  }

  async findManyByDraftId(draftId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneValidation.findMany({
      where: { sceneDraftId: draftId },
      orderBy: { createdAt: 'desc' },
    })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneValidation.findUnique({ where: { id } })
  }
}

export const sceneValidationRepository = new SceneValidationRepository()
