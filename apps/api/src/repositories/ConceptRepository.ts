import { prisma } from '../lib/prisma'

export class ConceptRepository {
  async createMany(projectId: string, concepts: any[]) {
    return prisma.$transaction(
      concepts.map(c => prisma.novelConcept.create({ data: { projectId, ...c } }))
    )
  }

  async findByProjectId(projectId: string) {
    return prisma.novelConcept.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } })
  }

  async findById(id: string) {
    return prisma.novelConcept.findUnique({ where: { id } })
  }

  async deactivateByProjectId(projectId: string) {
    return prisma.novelConcept.deleteMany({ where: { projectId } })
  }
}

export const conceptRepository = new ConceptRepository()