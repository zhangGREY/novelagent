import { prisma, PrismaTransaction } from '../../lib/prisma'
import { AppError, ErrorCode } from '../../utils/errors'

export interface ProposedCanonFact {
  category: string
  subject: string
  predicate: string
  value: string
  evidence?: string
}

export interface CanonConflict {
  code: string
  severity: 'HIGH'
  message: string
  evidence: string
  canonFactId: string
  canonSource: string
  proposed: ProposedCanonFact
}

function stringify(value: unknown) {
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function conflictCode(existing: { category: string; value: string }, proposed: ProposedCanonFact) {
  if (proposed.category === 'TIME') {
    const previous = Number(existing.value)
    const next = Number(proposed.value)
    return Number.isFinite(previous) && Number.isFinite(next) && next < previous
      ? 'TIMELINE_REGRESSION'
      : null
  }
  if (proposed.category === 'FORESHADOWING_STATUS') {
    return existing.value === 'RESOLVED' && proposed.value === 'OPEN'
      ? 'FORESHADOWING_REOPENED'
      : existing.value !== proposed.value ? 'FORESHADOWING_STATUS_CONFLICT' : null
  }
  if (existing.value === proposed.value) return null
  const codes: Record<string, string> = {
    LOCATION: 'CHARACTER_LOCATION_CONFLICT',
    ABILITY: 'ABILITY_CONFLICT',
    VOICE: 'VOICE_DRIFT',
    MOTIVATION: 'MOTIVATION_DRIFT',
  }
  return codes[proposed.category] || 'CANON_CONFLICT'
}

export class StoryCanonService {
  async seedPlanningFacts(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        constraints: { where: { isActive: true } },
      },
    })
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

    const selectedConcept = project.concepts.find((item) => item.id === project.selectedConceptId)
      || project.concepts[0]
    const seeds: Array<ProposedCanonFact & { sourceId: string }> = []

    if (selectedConcept) {
      if (selectedConcept.protagonistName) seeds.push({ category: 'IDENTITY', subject: selectedConcept.protagonistName, predicate: 'identity', value: selectedConcept.protagonistSetting || '主角', sourceId: selectedConcept.id })
      if (selectedConcept.goldenFinger) seeds.push({ category: 'ABILITY', subject: selectedConcept.protagonistName || '主角', predicate: 'ability', value: selectedConcept.goldenFinger, sourceId: selectedConcept.id })
      if (selectedConcept.mainConflict) seeds.push({ category: 'CONFLICT', subject: 'story', predicate: 'mainConflict', value: selectedConcept.mainConflict, sourceId: selectedConcept.id })
    }
    if (project.worldSetting) {
      seeds.push({ category: 'WORLD', subject: 'world', predicate: 'worldview', value: project.worldSetting.worldview, sourceId: project.worldSetting.id })
      if (project.worldSetting.powerSystem) seeds.push({ category: 'WORLD', subject: 'world', predicate: 'powerSystem', value: project.worldSetting.powerSystem, sourceId: project.worldSetting.id })
      if (project.worldSetting.rules) seeds.push({ category: 'RULE', subject: 'world', predicate: 'rules', value: project.worldSetting.rules, sourceId: project.worldSetting.id })
    }
    for (const character of project.characters) {
      if (character.identity) seeds.push({ category: 'IDENTITY', subject: character.name, predicate: 'identity', value: character.identity, sourceId: character.id })
      if (character.personality) seeds.push({ category: 'VOICE', subject: character.name, predicate: 'voice', value: character.personality, sourceId: character.id })
      if (character.goal) seeds.push({ category: 'MOTIVATION', subject: character.name, predicate: 'motivation', value: character.goal, sourceId: character.id })
      if (character.ability) seeds.push({ category: 'ABILITY', subject: character.name, predicate: 'ability', value: character.ability, sourceId: character.id })
    }
    for (const constraint of project.constraints) {
      seeds.push({ category: 'CONSTRAINT', subject: 'story', predicate: constraint.constraintType, value: constraint.content, sourceId: constraint.id })
    }

    for (const seed of seeds) {
      const existing = await prisma.storyCanonFact.findFirst({
        where: {
          projectId,
          sourceType: 'PLANNING',
          sourceId: seed.sourceId,
          category: seed.category,
          subject: seed.subject,
          predicate: seed.predicate,
          value: seed.value,
        },
      })
      if (!existing) {
        await prisma.storyCanonFact.create({
          data: {
            projectId,
            category: seed.category,
            subject: seed.subject,
            predicate: seed.predicate,
            value: stringify(seed.value),
            sourceType: 'PLANNING',
            sourceId: seed.sourceId,
          },
        })
      }
    }

    return prisma.storyCanonFact.findMany({
      where: { projectId, sourceType: 'PLANNING' },
      orderBy: { createdAt: 'asc' },
    })
  }

  async detectConflicts(projectId: string, chapterNo: number, proposedFacts: ProposedCanonFact[]) {
    const active = await prisma.storyCanonFact.findMany({
      where: {
        projectId,
        status: 'ACTIVE',
        validFromChapter: { lte: chapterNo },
        OR: [{ validToChapter: null }, { validToChapter: { gte: chapterNo } }],
      },
    })
    const conflicts: CanonConflict[] = []
    for (const proposed of proposedFacts) {
      const candidates = active.filter((fact) =>
        fact.subject === proposed.subject && fact.predicate === proposed.predicate
      )
      for (const fact of candidates) {
        const code = conflictCode(fact, proposed)
        if (!code) continue
        conflicts.push({
          code,
          severity: 'HIGH',
          message: `${proposed.subject}.${proposed.predicate} 与故事事实冲突`,
          evidence: proposed.evidence || `${proposed.subject}.${proposed.predicate}=${proposed.value}`,
          canonFactId: fact.id,
          canonSource: `${fact.sourceType}:${fact.sourceId}`,
          proposed,
        })
      }
    }
    return conflicts
  }

  async applyAcceptedFacts(
    projectId: string,
    chapterNo: number,
    sourceId: string,
    proposedFacts: ProposedCanonFact[],
    tx?: PrismaTransaction,
  ) {
    const client = tx ?? prisma
    const created = []
    for (const fact of proposedFacts) {
      const alreadyApplied = await client.storyCanonFact.findFirst({
        where: {
          projectId,
          sourceType: 'AUTHOR_DECISION',
          sourceId,
          category: fact.category,
          subject: fact.subject,
          predicate: fact.predicate,
          value: stringify(fact.value),
        },
      })
      if (alreadyApplied) {
        created.push(alreadyApplied)
        continue
      }
      const previous = await client.storyCanonFact.findMany({
        where: {
          projectId,
          subject: fact.subject,
          predicate: fact.predicate,
          status: 'ACTIVE',
        },
      })
      const replacement = await client.storyCanonFact.create({
        data: {
          projectId,
          category: fact.category,
          subject: fact.subject,
          predicate: fact.predicate,
          value: stringify(fact.value),
          evidence: fact.evidence,
          sourceType: 'AUTHOR_DECISION',
          sourceId,
          validFromChapter: chapterNo,
        },
      })
      if (previous.length > 0) {
        await client.storyCanonFact.updateMany({
          where: { id: { in: previous.map((item) => item.id) } },
          data: {
            status: 'SUPERSEDED',
            validToChapter: Math.max(0, chapterNo - 1),
            supersededById: replacement.id,
          },
        })
      }
      created.push(replacement)
    }
    return created
  }
}

export const storyCanonService = new StoryCanonService()
