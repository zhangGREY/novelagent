import { prisma } from '../lib/prisma'

export class ConstraintRepository {
  async create(projectId: string, input: { constraintType: string; content: string; source?: string }) {
    return prisma.projectConstraint.create({
      data: { projectId, ...input, source: input.source || 'user' },
    })
  }

  async findByProjectId(projectId: string) {
    return prisma.projectConstraint.findMany({
      where: { projectId, isActive: true },
      orderBy: { createdAt: 'desc' },
    })
  }

  async update(id: string, data: { content?: string; isActive?: boolean }) {
    return prisma.projectConstraint.update({ where: { id }, data })
  }

  async delete(id: string) {
    return prisma.projectConstraint.update({ where: { id }, data: { isActive: false } })
  }
}

export const constraintRepository = new ConstraintRepository()