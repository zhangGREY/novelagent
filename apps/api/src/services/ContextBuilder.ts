import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { outlineRepository } from '../repositories/OutlineRepository'
import { reviewRepository } from '../repositories/ReviewRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { temporalStateService } from './TemporalStateService'
import { snapshotService } from './SnapshotService'
import { eventLogService } from './EventLogService'
import { retrievalService, tensionCurveService } from './V25KnowledgeServices'

export class ContextBuilder {
  async buildConceptContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, constraints: project.constraints }
  }

  async buildSettingContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, constraints: project.constraints }
  }

  async buildCharacterContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      worldSetting: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, worldSetting: project.worldSetting, constraints: project.constraints }
  }

  async buildOutlineContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      worldSetting: true,
      characters: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildChapterContext(projectId: string, chapterNo: number) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      worldSetting: true,
      characters: true,
      outlines: { where: { chapterNo } },
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    const currentOutline = project.outlines[0]
    return { project, selectedConcept, worldSetting: project.worldSetting, characters: project.characters, currentOutline, constraints: project.constraints }
  }

  async buildReviewContext(projectId: string, chapterNo: number) {
    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    const outline = await outlineRepository.findByChapterNo(projectId, chapterNo)
    const project = await projectRepository.findWithIncludes(projectId, {
      worldSetting: true,
      characters: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, chapterContent: chapter?.content || '', currentOutline: outline, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildReviewContextV25(projectId: string, chapterNo: number) {
    const baseContext = await this.buildReviewContext(projectId, chapterNo)
    const [retrieval, tensionAnalysis] = await Promise.all([
      retrievalService.retrieveForReview({ projectId, chapterNo }),
      tensionCurveService.analyzeRecentTension({ projectId, chapterNo: chapterNo - 1, windowSize: 5 }),
    ])
    return {
      ...baseContext,
      knowledgeEntries: retrieval.knowledgeEntries,
      genreRules: retrieval.genreRules,
      writingTemplates: retrieval.writingTemplates,
      styleCorpus: retrieval.styleCorpus,
      experienceRules: retrieval.experienceRules,
      recentTensionPoints: retrieval.recentTensionPoints,
      tensionAnalysis,
      retrievalMeta: retrieval.retrievalMeta,
      contextMeta: {
        builderVersion: '2.5' as const,
        chapterNo,
        knowledgeCount: retrieval.knowledgeEntries.length,
        genreRuleCount: retrieval.genreRules.length,
        templateCount: retrieval.writingTemplates.length,
        styleCorpusCount: retrieval.styleCorpus.length,
        experienceRuleCount: retrieval.experienceRules.length,
        tensionPointCount: retrieval.recentTensionPoints.length,
      },
    }
  }

  async buildPolishContext(projectId: string, chapterNo: number) {
    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    const review = chapter ? await reviewRepository.findByChapterId(chapter.id) : null
    const project = await projectRepository.findWithIncludes(projectId, {
      worldSetting: true,
      characters: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, chapterContent: chapter?.content || '', reviewResult: review, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildPolishContextV25(projectId: string, chapterNo: number) {
    const baseContext = await this.buildPolishContext(projectId, chapterNo)
    const [retrieval, tensionAnalysis] = await Promise.all([
      retrievalService.retrieveForPolish({ projectId, chapterNo }),
      tensionCurveService.analyzeRecentTension({ projectId, chapterNo: chapterNo - 1, windowSize: 5 }),
    ])
    return {
      ...baseContext,
      knowledgeEntries: retrieval.knowledgeEntries,
      genreRules: retrieval.genreRules,
      writingTemplates: retrieval.writingTemplates,
      styleCorpus: retrieval.styleCorpus,
      experienceRules: retrieval.experienceRules,
      recentTensionPoints: retrieval.recentTensionPoints,
      tensionAnalysis,
      retrievalMeta: retrieval.retrievalMeta,
      contextMeta: {
        builderVersion: '2.5' as const,
        chapterNo,
        knowledgeCount: retrieval.knowledgeEntries.length,
        genreRuleCount: retrieval.genreRules.length,
        templateCount: retrieval.writingTemplates.length,
        styleCorpusCount: retrieval.styleCorpus.length,
        experienceRuleCount: retrieval.experienceRules.length,
        tensionPointCount: retrieval.recentTensionPoints.length,
      },
    }
  }

  // V1.5: Build continuation chapter context with summaries, events, states, foreshadowing
  async buildContinuationChapterContext(projectId: string, chapterNo: number) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      worldSetting: true,
      characters: true,
      outlines: { where: { chapterNo } },
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    const currentOutline = project.outlines[0]

    // Get latest character states (deduplicated by characterName)
    const latestCharacterStates = await characterStateRepository.findLatestStates(projectId)

    // Get recent summaries (last 3 chapters before current)
    const recentSummaries = await chapterSummaryRepository.findRecentByProject(projectId, chapterNo, 3)

    // Get important events
    const importantEvents = await storyEventRepository.findImportantByProject(projectId, 3, 20)

    // Get open foreshadowing
    const openForeshadowing = await foreshadowingRepository.findOpenByProject(projectId, 10)

    // Get previous chapter ending (800-1200 chars)
    let previousChapterEnding = ''
    if (chapterNo > 1) {
      const prevChapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo - 1)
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

// V2.0: Build chapter context with temporal state, snapshots, and event retrieval
  async buildChapterContextV2(input: { projectId: string; chapterNo: number; maxTokens?: number }) {
    const { projectId, chapterNo, maxTokens } = input
    const maxChars = maxTokens ? maxTokens * 2 : 24000 // rough char estimate

    // 1. Base project info (same as V1.5)
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      worldSetting: true,
      characters: true,
      outlines: { where: { chapterNo } },
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    const currentOutline = project.outlines[0]

    // 2. TemporalState
    const temporalState = await temporalStateService.getStateForContext(projectId)

    // 3. Latest snapshot before current chapter
    const latestSnapshot = await snapshotService.getLatestBeforeChapter(projectId, chapterNo)

    // 4. Recent chapter summaries (3-5 before current)
    const recentCount = chapterNo <= 10 ? 5 : 3
    const recentChapterSummaries = await chapterSummaryRepository.findRecentByProject(projectId, chapterNo, recentCount)

    // 5. Important events (importance >= 4)
    const importantEvents = await eventLogService.getImportantEventsForContext(projectId, chapterNo, 10)

    // 6. Related events based on outline keywords
    let relatedEvents: any[] = []
    if (currentOutline) {
      const outlineChars = project.characters.map((c: any) => c.name).filter(Boolean)
      relatedEvents = await eventLogService.getRelatedEvents(projectId, {
        characterNames: outlineChars,
        minImportance: 3,
        limit: 10,
      })
    }

    // 7. Character states (from TemporalState activeCharacters, supplemented by DB)
    const characterStates = await characterStateRepository.findLatestStates(projectId)

    // 8. Active foreshadowing
    const activeForeshadowing = await foreshadowingRepository.findOpenByProject(projectId, 10)

    // 9. Previous chapter ending
    let previousChapterEnding = ''
    if (chapterNo > 1) {
      const prevChapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo - 1)
      if (prevChapter) {
        const fullContent = prevChapter.finalContent || prevChapter.polishedContent || prevChapter.content || ''
        previousChapterEnding = fullContent.substring(Math.max(0, fullContent.length - 1200))
      }
    }

    // Build context with budget control
    const context = {
      projectInfo: project.genre + '/' + project.style,
      selectedConcept,
      temporalState,
      latestSnapshot,
      recentChapterSummaries,
      importantEvents,
      relatedEvents,
      characterStates,
      activeForeshadowing,
      currentOutline,
      constraints: project.constraints,
      previousChapterEnding,
      contextMeta: {
        builderVersion: '2.0' as const,
        chapterNo,
        usedSnapshotId: latestSnapshot?.id,
        eventCount: importantEvents.length + relatedEvents.length,
        summaryCount: recentChapterSummaries.length,
        characterStateCount: characterStates.length,
        foreshadowingCount: activeForeshadowing.length,
      },
    }

    // Apply character budget (simplified - just truncate stringified context if over limit)
    const contextStr = JSON.stringify(context)
    if (contextStr.length > maxChars) {
      // Trim low priority items
      if (context.relatedEvents.length > 3) context.relatedEvents = context.relatedEvents.slice(0, 3)
      if (context.importantEvents.length > 5) context.importantEvents = context.importantEvents.slice(0, 5)
      if (context.recentChapterSummaries.length > 3) context.recentChapterSummaries = context.recentChapterSummaries.slice(0, 3)
    }

    return context
  }

  // V2.5: V2 temporal context plus knowledge, templates, style samples, experience rules, and tension analysis.
  async buildChapterContextV25(input: { projectId: string; chapterNo: number; maxTokens?: number }) {
    const baseContext = await this.buildChapterContextV2(input)
    const [retrieval, tensionAnalysis] = await Promise.all([
      retrievalService.retrieveForChapterGeneration({ projectId: input.projectId, chapterNo: input.chapterNo }),
      tensionCurveService.analyzeRecentTension({ projectId: input.projectId, chapterNo: input.chapterNo - 1, windowSize: 5 }),
    ])
    return {
      ...baseContext,
      knowledgeEntries: retrieval.knowledgeEntries,
      genreRules: retrieval.genreRules,
      writingTemplates: retrieval.writingTemplates,
      styleCorpus: retrieval.styleCorpus,
      experienceRules: retrieval.experienceRules,
      recentTensionPoints: retrieval.recentTensionPoints,
      tensionAnalysis,
      retrievalMeta: retrieval.retrievalMeta,
      contextMeta: {
        ...baseContext.contextMeta,
        builderVersion: '2.5' as const,
        knowledgeCount: retrieval.knowledgeEntries.length,
        genreRuleCount: retrieval.genreRules.length,
        templateCount: retrieval.writingTemplates.length,
        styleCorpusCount: retrieval.styleCorpus.length,
        experienceRuleCount: retrieval.experienceRules.length,
        tensionPointCount: retrieval.recentTensionPoints.length,
      },
    }
  }

}

export const contextBuilder = new ContextBuilder()
