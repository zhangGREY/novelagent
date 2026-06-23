import { prisma, PrismaTransaction } from '../lib/prisma'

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

  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterCard.create({ data: { projectId: data.projectId, ...mapCharacterFields(data) } })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterCard.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } })
  }

  async findById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterCard.findUnique({ where: { id } })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    const updateData: Record<string, any> = {}
    const allowedFields = ['name', 'role', 'identity', 'personality', 'goal', 'motivation', 'secret', 'ability', 'weakness', 'growthArc', 'firstAppearanceChapter']
    for (const key of allowedFields) {
      if (data[key] !== undefined) updateData[key] = data[key]
    }
    if (data.relationship !== undefined) {
      updateData.relationship = typeof data.relationship === 'string' ? data.relationship : JSON.stringify(data.relationship)
    }
    return (tx ?? prisma).characterCard.update({ where: { id }, data: updateData })
  }

  async deleteById(id: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterCard.delete({ where: { id } })
  }

  async deleteByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterCard.deleteMany({ where: { projectId } })
  }
}

export const characterRepository = new CharacterRepository()
