import { prisma } from '../lib/prisma'

export class CharacterRepository {
  async createMany(projectId: string, characters: any[]) {
    return prisma.$transaction(
      characters.map(c => prisma.characterCard.create({ data: { projectId, ...c } }))
    )
  }

  async findByProjectId(projectId: string) {
    return prisma.characterCard.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } })
  }
}

export const characterRepository = new CharacterRepository()