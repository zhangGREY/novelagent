import { prisma, PrismaTransaction } from '../lib/prisma'

export class ConceptRepository {
  async createMany(projectId: string, concepts: any[], tx?: PrismaTransaction) {
    if (tx) {
      return Promise.all(concepts.map(c => tx.novelConcept.create({ data: { projectId, ...c } })))
    }
    return prisma.$transaction(
      concepts.map(c => prisma.novelConcept.create({ data: { projectId, ...c } }))
    )
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelConcept.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelConcept.findUnique({ where: { id } })
  }

  async deactivateByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).novelConcept.deleteMany({ where: { projectId } })
  }
}

export const conceptRepository = new ConceptRepository()