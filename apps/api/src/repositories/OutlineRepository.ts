import { prisma } from '../lib/prisma'

export class OutlineRepository {
  async createMany(projectId: string, outlines: any[]) {
    return prisma.$transaction(
      outlines.map(o => prisma.novelOutline.create({ data: { projectId, ...o } }))
    )
  }

  async findByProjectId(projectId: string) {
    return prisma.novelOutline.findMany({ where: { projectId }, orderBy: { chapterNo: 'asc' } })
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