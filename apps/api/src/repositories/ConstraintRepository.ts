import { prisma, PrismaTransaction } from '../lib/prisma'

export class ConstraintRepository {
  async create(projectId: string, input: { constraintType: string; content: string; source?: string }, tx?: PrismaTransaction) {
    return (tx ?? prisma).projectConstraint.create({
      data: { projectId, ...input, source: input.source || 'user' },
    })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).projectConstraint.findMany({
      where: { projectId, isActive: true },
      orderBy: { createdAt: 'desc' },
    })
  }

  async update(id: string, data: { content?: string; isActive?: boolean }, tx?: PrismaTransaction) {
    return (tx ?? prisma).projectConstraint.update({ where: { id }, data })
  }

  async delete(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).projectConstraint.update({ where: { id }, data: { isActive: false } })
  }
}

export const constraintRepository = new ConstraintRepository()