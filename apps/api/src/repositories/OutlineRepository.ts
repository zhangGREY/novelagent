import { prisma } from '../lib/prisma'

export class OutlineRepository {
  async createMany(projectId: string, outlines: any[]) {
    return prisma.$transaction(
      outlines.map(o => prisma.novelOutline.create({ data: { projectId, ...o } }))
    )
  }

  async upsertMany(projectId: string, outlines: any[]) {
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

  async findByProjectId(projectId: string, options?: { skip?: number; take?: number }) {
    return prisma.novelOutline.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'asc' },
      ...(options?.skip !== undefined ? { skip: options.skip } : {}),
      ...(options?.take !== undefined ? { take: options.take } : {}),
    })
  }

  async countByProjectId(projectId: string) {
    return prisma.novelOutline.count({ where: { projectId } })
  }

  async findByChapterNo(projectId: string, chapterNo: number) {
    return prisma.novelOutline.findFirst({
      where: { projectId, chapterNo },
    })
  }

  async update(id: string, data: any) {
    return prisma.novelOutline.update({ where: { id }, data })
  }
}

export const outlineRepository = new OutlineRepository()
