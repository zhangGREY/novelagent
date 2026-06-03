import { prisma } from '../lib/prisma'

export class CharacterStateRepository {
  async findLatestStates(projectId: string) {
    const states = await prisma.characterState.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'desc' },
    })
    const seen = new Map<string, any>()
    for (const s of states) {
      if (!seen.has(s.characterName)) seen.set(s.characterName, s)
    }
    return Array.from(seen.values())
  }

  async findByCharacter(projectId: string, characterName: string) {
    return prisma.characterState.findMany({
      where: { projectId, characterName },
      orderBy: { chapterNo: 'desc' },
    })
  }

  async findByChapter(projectId: string, chapterNo: number) {
    return prisma.characterState.findMany({ where: { projectId, chapterNo } })
  }

  async createMany(projectId: string, chapterNo: number, states: any[]) {
    const created = []
    for (const state of states) {
      created.push(await prisma.characterState.create({
        data: { projectId, chapterNo, ...state },
      }))
    }
    return created
  }
}

export const characterStateRepository = new CharacterStateRepository()