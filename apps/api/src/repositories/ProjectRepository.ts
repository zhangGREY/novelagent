import { prisma, PrismaTransaction } from '../lib/prisma'
import { CreateProjectInput, UpdateProjectInput } from '@novel-agent/shared'

function serializePreferences(input: CreateProjectInput | UpdateProjectInput) {
  if (input.preferences && typeof input.preferences === 'object') {
    return { ...input, preferences: JSON.stringify(input.preferences) }
  }
  return input
}

function deserializePreferences(project: any) {
  if (project && typeof project.preferences === 'string') {
    try { project.preferences = JSON.parse(project.preferences) } catch { /* keep as-is */ }
  }
  return project
}

export class ProjectRepository {
  async create(input: CreateProjectInput, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.create({ data: serializePreferences(input) as any })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    const project = await (tx ?? prisma).novelProject.findUnique({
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
    return deserializePreferences(project)
  }

  async findForRecovery(id: string, tx?: PrismaTransaction) {
    const project = await (tx ?? prisma).novelProject.findUnique({
      where: { id },
      include: {
        chapters: { orderBy: { chapterNo: 'desc' }, take: 1 },
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: true,
      },
    })
    return deserializePreferences(project)
  }

  async findMany(options?: { skip?: number; take?: number }, tx?: PrismaTransaction) {
    const projects = await (tx ?? prisma).novelProject.findMany({
      orderBy: { createdAt: 'desc' },
      include: { concepts: true },
      ...(options?.skip !== undefined ? { skip: options.skip } : {}),
      ...(options?.take !== undefined ? { take: options.take } : {}),
    })
    return projects.map(deserializePreferences)
  }

  async count(tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.count()
  }

  async update(id: string, input: UpdateProjectInput, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelProject.update({ where: { id }, data: serializePreferences(input) as any })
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