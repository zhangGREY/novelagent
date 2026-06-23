import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function stringifyIfNeeded(val: any): string | null {
  if (!val) return null
  if (typeof val === 'string') return val
  return JSON.stringify(val)
}

async function migrate() {
  console.log('Starting V1.5 to V2.0 migration...')

  const projects = await prisma.novelProject.findMany({ include: { chapters: true } })

  for (const project of projects) {
    console.log('Migrating project:', project.id, project.title || '')

    // 1. Create TemporalState if missing
    const existingState = await prisma.temporalState.findUnique({ where: { projectId: project.id } })
    if (!existingState) {
      const summaries = await prisma.chapterSummary.findMany({ where: { projectId: project.id }, orderBy: { chapterNo: 'asc' } })
      const events = await prisma.storyEvent.findMany({ where: { projectId: project.id } })
      const charStates = await prisma.characterState.findMany({ where: { projectId: project.id }, orderBy: { chapterNo: 'desc' } })
      const foreshadowing = await prisma.foreshadowingItem.findMany({ where: { projectId: project.id, status: 'OPEN' } })

      const maxChapterNo = project.chapters.length > 0
        ? Math.max(...project.chapters.filter((c: any) => c.finalContent).map((c: any) => c.chapterNo))
        : 0

      const seen = new Map<string, any>()
      for (const s of charStates) { if (!seen.has(s.characterName)) seen.set(s.characterName, s) }
      const latestCharStates = Array.from(seen.values())
      const locations = new Set(latestCharStates.map((s: any) => s.location).filter(Boolean))

      const activeConflicts = events
        .filter((e: any) => e.eventType === 'CONFLICT_START' || e.eventType === 'CONFLICT_ESCALATE')
        .map((e: any) => ({ title: e.title, status: 'active' }))

      await prisma.temporalState.create({
        data: {
          projectId: project.id,
          currentChapterNo: maxChapterNo,
          globalStorySummary: summaries.map((s: any) => s.summary).filter(Boolean).join('\n').substring(0, 3000),
          activeConflicts: stringifyIfNeeded(activeConflicts),
          activeForeshadowing: stringifyIfNeeded(foreshadowing.map((f: any) => ({ id: f.id, content: f.content, importance: f.importance }))),
          activeCharacters: stringifyIfNeeded(latestCharStates.map((s: any) => ({ characterName: s.characterName, location: s.location, powerLevel: s.powerLevel }))),
          currentLocations: stringifyIfNeeded(Array.from(locations)),
          worldState: stringifyIfNeeded({}),
          relationshipState: stringifyIfNeeded({}),
        },
      })
      console.log('  Created TemporalState')
    }

    // 2. Sync StoryEvents to EventLog (idempotent via sourceId)
    for (const chapter of project.chapters) {
      const storyEvents = await prisma.storyEvent.findMany({ where: { projectId: project.id, chapterNo: chapter.chapterNo } })
      for (const se of storyEvents) {
        const already = await prisma.eventLog.findFirst({ where: { projectId: project.id, sourceId: se.id } })
        if (already) continue
        await prisma.eventLog.create({
          data: {
            projectId: project.id,
            chapterNo: chapter.chapterNo,
            eventType: se.eventType || 'PLOT_ADVANCE',
            title: se.title,
            detail: se.description || '',
            participants: stringifyIfNeeded(se.involvedCharacters),
            relatedCharacters: stringifyIfNeeded(se.involvedCharacters),
            relatedLocations: stringifyIfNeeded(se.location ? [se.location] : null),
            cause: se.cause || null,
            consequence: se.consequence || null,
            importance: se.importance || 3,
            source: 'story_event_sync',
            sourceId: se.id,
          },
        })
      }
    }
    console.log('  Synced EventLogs')

    // 3. Create ChapterVersions
    for (const chapter of project.chapters) {
      const hasVersions = await prisma.chapterVersion.findFirst({ where: { chapterId: chapter.id } })
      if (hasVersions) continue

      let vno = 0
      if (chapter.content) {
        vno++
        await prisma.chapterVersion.create({ data: { projectId: project.id, chapterId: chapter.id, chapterNo: chapter.chapterNo, versionNo: vno, versionType: 'RAW_GENERATED', content: chapter.content, title: chapter.title, changeReason: 'Migration', source: 'migration' } })
      }
      if (chapter.polishedContent && chapter.polishedContent !== chapter.content) {
        vno++
        await prisma.chapterVersion.create({ data: { projectId: project.id, chapterId: chapter.id, chapterNo: chapter.chapterNo, versionNo: vno, versionType: 'POLISHED', content: chapter.polishedContent, title: chapter.title, changeReason: 'Migration', source: 'migration' } })
      }
      if (chapter.finalContent) {
        vno++
        await prisma.chapterVersion.create({ data: { projectId: project.id, chapterId: chapter.id, chapterNo: chapter.chapterNo, versionNo: vno, versionType: 'ACCEPTED', content: chapter.finalContent, title: chapter.title, changeReason: 'Migration', source: 'migration' } })
      }
    }
    console.log('  Created ChapterVersions')

    // 4. Auto snapshots every 5 chapters
    const accepted = project.chapters.filter((c: any) => c.finalContent)
    for (const ch of accepted) {
      if (ch.chapterNo % 5 !== 0) continue
      const exists = await prisma.stateSnapshot.findFirst({ where: { projectId: project.id, chapterNo: ch.chapterNo, snapshotType: 'AUTO_CHAPTER_INTERVAL' } })
      if (exists) continue
      const state = await prisma.temporalState.findUnique({ where: { projectId: project.id } })
      await prisma.stateSnapshot.create({ data: { projectId: project.id, snapshotType: 'AUTO_CHAPTER_INTERVAL', chapterNo: ch.chapterNo, title: 'Migration snapshot ch' + ch.chapterNo, summary: 'V1.5 migration auto snapshot', stateData: stringifyIfNeeded(state || {}), createdBy: 'migration_script' } })
    }

    // 5. Create LiveStateCache
    const existingCache = await prisma.liveStateCache.findUnique({ where: { projectId: project.id } })
    if (!existingCache) {
      await prisma.liveStateCache.create({ data: { projectId: project.id, cacheData: stringifyIfNeeded({ activeCharacters: [], activeLocations: [], activeConflicts: [], activeForeshadowing: [], recentEvents: [], recentSummaries: [], lastRefreshedAt: new Date().toISOString() }) } })
    }
    console.log('  Project migration complete')
  }

  console.log('Migration completed!')
  await prisma.$disconnect()
}

migrate().catch(async (err) => {
  console.error('Migration failed:', err)
  await prisma.$disconnect()
  process.exit(1)
})
