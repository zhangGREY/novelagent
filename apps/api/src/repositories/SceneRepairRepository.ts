import { prisma, PrismaTransaction } from '../lib/prisma'

export class SceneRepairRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneRepair.create({ data })
  }

  async countByDraftId(draftId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneRepair.count({
      where: { sceneDraftId: draftId },
    })
  }

  async findManyByDraftId(draftId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneRepair.findMany({
      where: { sceneDraftId: draftId },
      orderBy: { repairRound: 'asc' },
    })
  }
}

export const sceneRepairRepository = new SceneRepairRepository()
