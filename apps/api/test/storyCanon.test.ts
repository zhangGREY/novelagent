import { afterAll, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma'
import { storyCanonService } from '../src/services/canon/StoryCanonService'

const TEST_PREFIX = '__TEST__事实基线__'

async function createProject(name: string) {
  return prisma.novelProject.create({
    data: {
      title: TEST_PREFIX + name,
      genre: '玄幻',
      style: '热血',
      lengthType: '长篇',
      concepts: {
        create: {
          title: '龙魂',
          logline: '少年觉醒龙魂',
          summary: '林焱踏上丹道之路',
          sellingPoint: '丹道升级',
          protagonistName: '林焱',
          protagonistSetting: '被逐少年',
          goldenFinger: '龙魂推演丹方',
          mainConflict: '对抗丹宗',
        },
      },
      worldSetting: {
        create: {
          worldview: '玄元大陆',
          powerSystem: '炼体→凝气→筑基',
          rules: JSON.stringify(['不能无代价越级']),
        },
      },
      characters: {
        create: {
          name: '林焱',
          role: 'protagonist',
          identity: '被逐少年',
          personality: '隐忍果决',
          goal: '查明龙魂秘密',
          ability: '龙魂推演丹方',
        },
      },
    },
    include: { concepts: true },
  })
}

afterAll(async () => {
  await prisma.novelProject.deleteMany({
    where: { title: { startsWith: TEST_PREFIX } },
  })
})

describe('Story canon facts', () => {
  it('seeds planning facts without using an LLM and remains idempotent', async () => {
    const project = await createProject('seed')
    await prisma.novelProject.update({
      where: { id: project.id },
      data: { selectedConceptId: project.concepts[0].id },
    })

    const first = await storyCanonService.seedPlanningFacts(project.id)
    const second = await storyCanonService.seedPlanningFacts(project.id)

    expect(first.length).toBeGreaterThan(5)
    expect(second).toHaveLength(first.length)
    expect(await prisma.storyCanonFact.count({ where: { projectId: project.id } }))
      .toBe(first.length)
  })

  it('detects location, ability, timeline, foreshadowing, voice, and motivation conflicts', async () => {
    const project = await createProject('conflicts')
    await prisma.storyCanonFact.createMany({
      data: [
        { projectId: project.id, category: 'LOCATION', subject: '林焱', predicate: 'location', value: '丹宗', sourceType: 'CHAPTER', sourceId: 'c1', validFromChapter: 1 },
        { projectId: project.id, category: 'ABILITY', subject: '林焱', predicate: 'ability', value: '只能推演丹方', sourceType: 'PLANNING', sourceId: 'character' },
        { projectId: project.id, category: 'TIME', subject: 'story', predicate: 'timelineDay', value: '10', sourceType: 'CHAPTER', sourceId: 'c9', validFromChapter: 9 },
        { projectId: project.id, category: 'FORESHADOWING_STATUS', subject: '龙城线索', predicate: 'status', value: 'RESOLVED', sourceType: 'CHAPTER', sourceId: 'c8', validFromChapter: 8 },
        { projectId: project.id, category: 'VOICE', subject: '林焱', predicate: 'voice', value: '克制寡言', sourceType: 'PLANNING', sourceId: 'character' },
        { projectId: project.id, category: 'MOTIVATION', subject: '林焱', predicate: 'motivation', value: '查明龙魂秘密', sourceType: 'PLANNING', sourceId: 'character' },
      ],
    })

    const conflicts = await storyCanonService.detectConflicts(project.id, 10, [
      { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '魔域' },
      { category: 'ABILITY', subject: '林焱', predicate: 'ability', value: '瞬间传送' },
      { category: 'TIME', subject: 'story', predicate: 'timelineDay', value: '8' },
      { category: 'FORESHADOWING_STATUS', subject: '龙城线索', predicate: 'status', value: 'OPEN' },
      { category: 'VOICE', subject: '林焱', predicate: 'voice', value: '轻浮话多' },
      { category: 'MOTIVATION', subject: '林焱', predicate: 'motivation', value: '放弃龙魂秘密' },
    ])

    expect(new Set(conflicts.map((item) => item.code))).toEqual(new Set([
      'CHARACTER_LOCATION_CONFLICT',
      'ABILITY_CONFLICT',
      'TIMELINE_REGRESSION',
      'FORESHADOWING_REOPENED',
      'VOICE_DRIFT',
      'MOTIVATION_DRIFT',
    ]))
    expect(conflicts.every((item) => item.severity === 'HIGH')).toBe(true)
  })

  it('supersedes conflicting facts when an author override is accepted', async () => {
    const project = await createProject('override')
    const oldFact = await prisma.storyCanonFact.create({
      data: {
        projectId: project.id,
        category: 'LOCATION',
        subject: '林焱',
        predicate: 'location',
        value: '丹宗',
        sourceType: 'CHAPTER',
        sourceId: 'chapter-1',
        validFromChapter: 1,
      },
    })

    const [replacement] = await storyCanonService.applyAcceptedFacts(project.id, 2, 'decision-1', [
      { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '魔域', evidence: '作者确认林焱已传送至魔域' },
    ])

    const superseded = await prisma.storyCanonFact.findUniqueOrThrow({ where: { id: oldFact.id } })
    expect(superseded.status).toBe('SUPERSEDED')
    expect(superseded.validToChapter).toBe(1)
    expect(superseded.supersededById).toBe(replacement.id)
    expect(replacement.sourceType).toBe('AUTHOR_DECISION')
  })
})
