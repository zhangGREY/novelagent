import { prisma } from '../lib/prisma'
import { CreateProjectInput, UpdateProjectInput } from '@novel-agent/shared'

export class ProjectRepository {
  async create(input: CreateProjectInput) {
    return prisma.novelProject.create({ data: input })
  }

  async findById(id: string) {
    return prisma.novelProject.findUnique({
      where: { id },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: { orderBy: { chapterNo: 'asc' } },
        chapters: { orderBy: { chapterNo: 'asc' } },
        constraints: { where: { isActive: true } },
        aiLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
        reviews: true,
      },
    })
  }

  async findMany(options?: { skip?: number; take?: number }) {
    return prisma.novelProject.findMany({
      orderBy: { createdAt: 'desc' },
      include: { concepts: true },
      ...(options?.skip !== undefined ? { skip: options.skip } : {}),
      ...(options?.take !== undefined ? { take: options.take } : {}),
    })
  }

  async count() {
    return prisma.novelProject.count()
  }

  async update(id: string, input: UpdateProjectInput) {
    return prisma.novelProject.update({ where: { id }, data: input })
  }

  async updateStatus(id: string, status: string, currentStage?: string) {
    return prisma.novelProject.update({
      where: { id },
      data: { status, ...(currentStage !== undefined ? { currentStage } : {}) },
    })
  }
}

export const projectRepository = new ProjectRepository()