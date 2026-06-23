import { prisma, PrismaTransaction } from '../lib/prisma'
import { Prisma } from '@prisma/client'

export class SceneDraftRepository {
  async findManyByProjectAndChapter(
    projectId: string,
    chapterNo: number,
    opts?: { include?: Prisma.SceneDraftInclude; beforeSceneNo?: number },
    tx?: PrismaTransaction,
  ) {
    return (tx ?? prisma).sceneDraft.findMany({
      where: {
        projectId,
        chapterNo,
        ...(opts?.beforeSceneNo ? { sceneNo: { lt: opts.beforeSceneNo } } : {}),
      },
      orderBy: { sceneNo: 'asc' },
      ...(opts?.include ? { include: opts.include } : {}),
    })
  }

  async findByCompoundKey(
    projectId: string,
    chapterNo: number,
    sceneNo: number,
    tx?: PrismaTransaction,
  ) {
    return (tx ?? prisma).sceneDraft.findFirst({
      where: { projectId, chapterNo, sceneNo },
    })
  }

  async findById(id: string, include?: Prisma.SceneDraftInclude, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneDraft.findUnique({
      where: { id },
      ...(include ? { include } : {}),
    })
  }

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneDraft.create({ data })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneDraft.update({ where: { id }, data })
  }

  async updateManyByProjectAndChapter(
    projectId: string,
    chapterNo: number,
    data: any,
    tx?: PrismaTransaction,
  ) {
    return (tx ?? prisma).sceneDraft.updateMany({
      where: { projectId, chapterNo },
      data,
    })
  }

  async countByProjectAndChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).sceneDraft.count({ where: { projectId, chapterNo } })
  }
}

export const sceneDraftRepository = new SceneDraftRepository()
