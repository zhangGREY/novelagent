import { prisma, PrismaTransaction } from '../lib/prisma'

export class ScenePlanRepository {
  async findManyByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.findMany({
      where: { projectId, chapterNo },
      orderBy: { sceneNo: 'asc' },
    })
  }

  async deleteManyByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.deleteMany({
      where: { projectId, chapterNo },
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.create({ data })
  }

  async findByCompoundKey(projectId: string, chapterNo: number, sceneNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.findUnique({
      where: { projectId_chapterNo_sceneNo: { projectId, chapterNo, sceneNo } },
    })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.findUnique({ where: { id } })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.update({ where: { id }, data })
  }

  async updateManyByProjectAndChapter(projectId: string, chapterNo: number, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.updateMany({ where: { projectId, chapterNo }, data })
  }

  async countByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).scenePlan.count({ where: { projectId, chapterNo } })
  }
}

export const scenePlanRepository = new ScenePlanRepository()
