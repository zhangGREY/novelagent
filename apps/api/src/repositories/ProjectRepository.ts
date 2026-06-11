import { prisma, PrismaTransaction } from '../lib/prisma'
import { CreateProjectInput, UpdateProjectInput } from '@novel-agent/shared'

export class ProjectRepository {
  async create(input: CreateProjectInput, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.create({ data: input })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.findUnique({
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

  async findForRecovery(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.findUnique({
      where: { id },
      include: {
        chapters: { orderBy: { chapterNo: 'desc' }, take: 1 },
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: true,
      },
    })
  }

  async findMany(options?: { skip?: number; take?: number }, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.findMany({
      orderBy: { createdAt: 'desc' },
      include: { concepts: true },
      ...(options?.skip !== undefined ? { skip: options.skip } : {}),
      ...(options?.take !== undefined ? { take: options.take } : {}),
    })
  }

  async count(tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.count()
  }

  async update(id: string, input: UpdateProjectInput, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.update({ where: { id }, data: input })
  }

  async updateStatus(id: string, status: string, currentStage?: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.update({
      where: { id },
      data: { status, ...(currentStage !== undefined ? { currentStage } : {}) },
    })
  }

  async findWithIncludes(id: string, include: Record<string, any>, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.findUnique({ where: { id }, include })
  }
}

export const projectRepository = new ProjectRepository()