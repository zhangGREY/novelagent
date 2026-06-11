import { prisma, PrismaTransaction } from '../lib/prisma'

export class CharacterStateRepository {
  async findLatestStates(projectId: string, tx?: PrismaTransaction) {
    const states = await (tx ?? prisma).characterState.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'desc' },
    })
    const seen = new Map<string, any>()
    for (const s of states) {
      if (!seen.has(s.characterName)) seen.set(s.characterName, s)
    }
    return Array.from(seen.values())
  }

  async findByCharacter(projectId: string, characterName: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterState.findMany({
      where: { projectId, characterName },
      orderBy: { chapterNo: 'desc' },
    })
  }

  async findByChapter(projectId: string, chapterNo: number, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterState.findMany({ where: { projectId, chapterNo } })
  }

  async countByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterState.count({ where: { projectId } })
  }

  async findDistinctCharacterNames(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterState.findMany({
      where: { projectId },
      distinct: ['characterName'],
      select: { characterName: true },
    })
  }

  async findLatestByCharacterName(projectId: string, characterName: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).characterState.findFirst({
      where: { projectId, characterName },
      orderBy: { chapterNo: 'desc' },
    })
  }

  async createMany(projectId: string, chapterNo: number, states: any[], tx?: PrismaTransaction) {
    const client = tx ?? prisma
    const created = []
    for (const state of states) {
      created.push(await client.characterState.create({
        data: { projectId, chapterNo, ...state },
      }))
    }
    return created
  }
}

export const characterStateRepository = new CharacterStateRepository()