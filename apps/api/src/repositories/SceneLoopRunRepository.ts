import { prisma, PrismaTransaction } from '../lib/prisma'

export class SceneLoopRunRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneLoopRun.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneLoopRun.update({ where: { id }, data })
  }

  async findManyByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneLoopRun.findMany({
      where: { projectId, chapterNo },
      orderBy: { startedAt: 'desc' },
    })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneLoopRun.findUnique({ where: { id } })
  }

  async findFirstByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneLoopRun.findFirst({
      where: { projectId, chapterNo },
      orderBy: { startedAt: 'desc' },
    })
  }
}

export const sceneLoopRunRepository = new SceneLoopRunRepository()
