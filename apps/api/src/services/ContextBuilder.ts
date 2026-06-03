import { prisma } from '../lib/prisma'

export class ContextBuilder {
  async buildConceptContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, constraints: project.constraints }
  }

  async buildSettingContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, constraints: project.constraints }
  }

  async buildCharacterContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, worldSetting: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, worldSetting: project.worldSetting, constraints: project.constraints }
  }

  async buildOutlineContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, worldSetting: true, characters: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildChapterContext(projectId: string, chapterNo: number) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, worldSetting: true, characters: true, outlines: { where: { chapterNo } }, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    const currentOutline = project.outlines[0]
    return { project, selectedConcept, worldSetting: project.worldSetting, characters: project.characters, currentOutline, constraints: project.constraints }
  }

  async buildReviewContext(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({ where: { projectId_chapterNo: { projectId, chapterNo } } })
    const outline = await prisma.novelOutline.findFirst({ where: { projectId, chapterNo } })
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { worldSetting: true, characters: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, chapterContent: chapter?.content || '', currentOutline: outline, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildPolishContext(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({ where: { projectId_chapterNo: { projectId, chapterNo } } })
    const review = chapter ? await prisma.chapterReview.findFirst({ where: { chapterId: chapter.id }, orderBy: { createdAt: 'desc' } }) : null
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { worldSetting: true, characters: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, chapterContent: chapter?.content || '', reviewResult: review, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  // V1.5: Build continuation chapter context with summaries, events, states, foreshadowing
  async buildContinuationChapterContext(projectId: string, chapterNo: number) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: { where: { chapterNo } },
        constraints: { where: { isActive: true } },
      },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    const currentOutline = project.outlines[0]

    // Get latest character states (deduplicated by characterName)
    const allStates = await prisma.characterState.findMany({
      where: { projectId },
      orderBy: { chapterNo: 'desc' },
    })
    const seen = new Map<string, any>()
    for (const s of allStates) {
      if (!seen.has(s.characterName)) seen.set(s.characterName, s)
    }
    const latestCharacterStates = Array.from(seen.values())

    // Get recent summaries (last 3 chapters before current)
    const recentSummaries = await prisma.chapterSummary.findMany({
      where: { projectId, chapterNo: { lt: chapterNo } },
      orderBy: { chapterNo: 'desc' },
      take: 3,
    })

    // Get important events
    const importantEvents = await prisma.storyEvent.findMany({
      where: { projectId, importance: { gte: 3 } },
      orderBy: [{ importance: 'desc' }, { chapterNo: 'asc' }],
      take: 20,
    })

    // Get open foreshadowing
    const openForeshadowing = await prisma.foreshadowingItem.findMany({
      where: { projectId, status: 'OPEN' },
      orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
      take: 10,
    })

    // Get previous chapter ending (800-1200 chars)
    let previousChapterEnding = ''
    if (chapterNo > 1) {
      const prevChapter = await prisma.novelChapter.findUnique({
        where: { projectId_chapterNo: { projectId, chapterNo: chapterNo - 1 } },
      })
      if (prevChapter) {
        const fullContent = prevChapter.finalContent || prevChapter.polishedContent || prevChapter.content || ''
        previousChapterEnding = fullContent.substring(Math.max(0, fullContent.length - 1200))
      }
    }

    return {
      project,
      selectedConcept,
      worldSetting: project.worldSetting,
      coreCharacters: project.characters,
      latestCharacterStates,
      recentSummaries,
      importantEvents,
      openForeshadowing,
      currentOutline,
      previousChapterEnding,
      constraints: project.constraints,
    }
  }
}

export const contextBuilder = new ContextBuilder()