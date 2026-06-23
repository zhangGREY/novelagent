import { prisma, PrismaTransaction } from '../lib/prisma'

export class OutlineRepository {
  async createMany(projectId: string, outlines: any[], tx?: PrismaTransaction) {
    if (tx) {
      return Promise.all(outlines.map(o => tx.novelOutline.create({ data: { projectId, ...o } })))
    }
    return prisma.$transaction(
      outlines.map(o => prisma.novelOutline.create({ data: { projectId, ...o } }))
    )
  }

  async upsertMany(projectId: string, outlines: any[], tx?: PrismaTransaction) {
    if (tx) {
      return Promise.all(outlines.map(o => tx.novelOutline.upsert({
        where: { projectId_chapterNo: { projectId, chapterNo: Number(o.chapterNo) } },
        update: {
          volumeNo: o.volumeNo,
          chapterTitle: o.chapterTitle,
          chapterGoal: o.chapterGoal,
          mainEvent: o.mainEvent,
          conflict: o.conflict,
          characterChange: o.characterChange,
          foreshadowing: o.foreshadowing,
          hook: o.hook,
          expectedWordCount: o.expectedWordCount,
          rawResponse: o.rawResponse,
        },
        create: { projectId, ...o },
      })))
    }
    return prisma.$transaction(
      outlines.map(o => prisma.novelOutline.upsert({
        where: { projectId_chapterNo: { projectId, chapterNo: Number(o.chapterNo) } },
        update: {
          volumeNo: o.volumeNo,
          chapterTitle: o.chapterTitle,
          chapterGoal: o.chapterGoal,
          mainEvent: o.mainEvent,
          conflict: o.conflict,
          characterChange: o.characterChange,
          foreshadowing: o.foreshadowing,
          hook: o.hook,
          expectedWordCount: o.expectedWordCount,
          rawResponse: o.rawResponse,
        },
        create: { projectId, ...o },
      }))
    )
  }

  async findByProjectId(projectId: string, options?: { skip?: number; take?: number }, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelOutline.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'asc' },
      ...(options?.skip !== undefined ? { skip: options.skip } : {}),
      ...(options?.take !== undefined ? { take: options.take } : {}),
    })
  }

  async countByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelOutline.count({ where: { projectId } })
  }

  async findByChapterNo(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelOutline.findFirst({
      where: { projectId, chapterNo },
    })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelOutline.update({ where: { id }, data })
  }

  async deleteByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelOutline.deleteMany({ where: { projectId } })
  }
}

export const outlineRepository = new OutlineRepository()
