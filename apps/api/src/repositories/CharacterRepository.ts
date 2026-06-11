import { prisma, PrismaTransaction } from '../lib/prisma'

// Map LLM output fields to Prisma schema fields
function mapCharacterFields(c: any) {
  return {
    name: c.name || '',
    role: c.role || 'supporting',
    identity: c.identity || null,
    personality: c.personality || null,
    goal: c.goal || null,
    motivation: c.motivation || null,
    secret: c.secret || null,
    ability: c.ability || null,
    weakness: c.weakness || null,
    relationship: typeof c.relationship === 'string' ? c.relationship : JSON.stringify(c.relationship || []),
    growthArc: c.growthArc || c.growthLine || null,
    firstAppearanceChapter: c.firstAppearanceChapter || null,
  }
}

export class CharacterRepository {
  async createMany(projectId: string, characters: any[], tx?: PrismaTransaction) {
    if (tx) {
      return Promise.all(characters.map(c => tx.characterCard.create({ data: { projectId, ...mapCharacterFields(c) } })))
    }
    return prisma.$transaction(
      characters.map(c => prisma.characterCard.create({ data: { projectId, ...mapCharacterFields(c) } }))
    )
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterCard.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } })
  }
}

export const characterRepository = new CharacterRepository()