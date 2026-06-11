import { prisma, PrismaTransaction } from '../lib/prisma'

export class SceneStatePatchRepository {
  async findManyByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneStatePatch.findMany({
      where: { projectId, chapterNo },
      orderBy: { sceneNo: 'asc' },
    })
  }

  async findManyByDraftId(draftId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneStatePatch.findMany({
      where: { sceneDraftId: draftId },
      orderBy: { createdAt: 'desc' },
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneStatePatch.create({ data })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneStatePatch.findUnique({ where: { id } })
  }

  async updateApplied(id: string, appliedToLiveState: boolean, appliedAt: Date, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneStatePatch.update({
      where: { id },
      data: { appliedToLiveState, appliedAt },
    })
  }
}

export const sceneStatePatchRepository = new SceneStatePatchRepository()
