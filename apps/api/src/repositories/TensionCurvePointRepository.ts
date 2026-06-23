import { prisma, PrismaTransaction } from '../lib/prisma'

export class TensionCurvePointRepository {
  async upsert(projectId: string, chapterNo: number, createData: any, updateData: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).tensionCurvePoint.upsert({
      where: { projectId_chapterNo: { projectId, chapterNo } },
      create: { projectId, chapterNo, ...createData },
      update: updateData,
    })
  }

  async findManyByProject(projectId: string, opts?: { orderBy?: 'asc' | 'desc' }, tx?: PrismaTransaction) {
    return (tx ?? prisma).tensionCurvePoint.findMany({
      where: { projectId },
      orderBy: { chapterNo: opts?.orderBy || 'asc' },
    })
  }

  async findRecent(projectId: string, upToChapterNo?: number, windowSize = 5, useStrictLt = false, tx?: PrismaTransaction) {
    const chapterNoFilter = upToChapterNo
      ? useStrictLt
        ? { chapterNo: { lt: upToChapterNo } }
        : { chapterNo: { lte: upToChapterNo } }
      : {}
    return (tx ?? prisma).tensionCurvePoint.findMany({
      where: {
        projectId,
        ...chapterNoFilter,
      },
      orderBy: { chapterNo: 'desc' },
      take: windowSize,
    })
  }

  async findFirstByProject(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).tensionCurvePoint.findFirst({
      where: { projectId },
      orderBy: { chapterNo: 'desc' },
    })
  }
}

export const tensionCurvePointRepository = new TensionCurvePointRepository()
