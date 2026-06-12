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

const GENRE_GUIDANCE: Record<string, string> = {
  '玄幻': '卖点逻辑：力量体系独特性+升级爽感。主角能力类型：修炼体系、血脉、器灵、功法。冲突来源：资源争夺、宗门斗争、天劫。金手指应有明确等级和瓶颈，世界观需有力量天花板。',
  '仙侠': '卖点逻辑：修仙体系+因果劫难+情感纠葛。主角能力类型：仙法、法宝、道心、因果。冲突来源：天劫、情劫、道争、因果纠缠。需注意修仙境界的递进感和劫难的必然性。',
  '都市': '卖点逻辑：现实共鸣+身份反差+行业深度。主角能力类型：专业技能、行业资源、信息差。冲突来源：职场竞争、家族博弈、社会阶层。金手指应与现实结合（如系统、重生记忆），避免过度超能力化。',
  '悬疑': '卖点逻辑：谜题设计+信息差+反转密度。主角能力类型：推理能力、观察力、心理分析。冲突来源：真相追寻、凶手博弈、制度黑幕。每个反转必须有伏笔支撑，禁止机械降神。',
  '历史': '卖点逻辑：时代特色+人物命运+权谋逻辑。主角能力类型：政治手腕、军事才能、文化影响力。冲突来源：权力斗争、民族矛盾、改革阻力。需尊重基本历史框架，权谋要有逻辑而非阴谋堆砌。',
  '言情': '卖点逻辑：情感张力+人物成长+关系递进。主角能力类型：性格魅力、情感智慧、成长蜕变。冲突来源：误会、阶层、家庭、自我认知。感情线必须有推动力而非被动等待，每段关系都应有独立价值。',
}

const RHYTHM_GUIDANCE: Record<string, string> = {
  '短篇': '篇幅≤30章。节奏紧凑，第1章必须冲突开场，前5章完成第一个小高潮，第10-15章中段大高潮，第20-25章最终高潮。无多余支线，每章推进主线。rhythm字段标注具体章节号。',
  '中篇': '篇幅30-100章。第1章冲突开场，前3章完成开篇吸引和压迫，第5-8章首次觉醒或转折，前10章形成明确主线方向。每10-15章一个小高潮，每30章一个大卷高潮。rhythm字段标注具体章节号和卷结构。',
  '长篇': '篇幅100+章。需要卷结构设计：每卷20-30章，卷末高潮。第1章冲突开场，前3章完成开篇吸引，前10章完成首卷核心事件和主角定位。每卷有独立的冲突-升级-高潮-收束节奏，卷间有升级和转折。rhythm字段标注卷结构和关键章数。',
}

export function buildPersonalPreferencesText(preferences: any): string {
  if (!preferences) return '无特别诉求'
  const lines: string[] = []
  const p = preferences as Record<string, any>
  if (p.preferredTropes?.length) lines.push('喜欢的套路（至少1个方案包含）：' + p.preferredTropes.join('、'))
  if (p.avoidedTropes?.length) lines.push('排斥的套路（所有方案绝对禁止）：' + p.avoidedTropes.join('、'))
  if (p.emotionalTone) lines.push('情感基调：' + p.emotionalTone)
  if (p.pacingPreference) lines.push('节奏偏好：' + p.pacingPreference)
  if (p.moralAlignment) lines.push('主角道德立场：' + p.moralAlignment)
  if (p.relationshipFocus) lines.push('关系线侧重：' + p.relationshipFocus)
  if (p.contentWarnings?.length) lines.push('内容禁区（绝对红线）：' + p.contentWarnings.join('、'))
  return lines.length > 0 ? lines.join('\n') : '无特别诉求'
}

export function resolveGenreGuidance(genre: string): string {
  for (const [key, value] of Object.entries(GENRE_GUIDANCE)) {
    if (genre.includes(key)) return value
  }
  return '请根据题材特点设计独特的力量体系、冲突来源和主角成长路径。金手指应有规则、限制和代价。'
}

export function resolveRhythmGuidance(lengthType: string): string {
  for (const [key, value] of Object.entries(RHYTHM_GUIDANCE)) {
    if (lengthType.includes(key)) return value
  }
  return RHYTHM_GUIDANCE['中篇']
}

export class ContextBuilder {
  async buildConceptContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return {
      project,
      constraints: project.constraints,
      personalPreferences: buildPersonalPreferencesText((project as any).preferences),
      genreGuidance: resolveGenreGuidance(project.genre),
      rhythmGuidance: resolveRhythmGuidance(project.lengthType),
    }
  }

  async buildSettingContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return {
      project,
      selectedConcept,
      constraints: project.constraints,
      personalPreferences: buildPersonalPreferencesText((project as any).preferences),
      genreGuidance: resolveGenreGuidance(project.genre),
    }
  }

  async buildCharacterContext(projectId: string) {
    const project = await projectRepository.findWithIncludes(projectId, {
      concepts: true,
      worldSetting: true,
      constraints: { where: { isActive: true } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return {
      project,
      selectedConcept,
      worldSetting: project.worldSetting,
      constraints: project.constraints,
      personalPreferences: buildPersonalPreferencesText((project as any).preferences),
      genreGuidance: resolveGenreGuidance(project.genre),
    }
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
    return {
      project,
      selectedConcept,
      worldSetting: project.worldSetting,
      characters: project.characters,
      constraints: project.constraints,
      personalPreferences: buildPersonalPreferencesText((project as any).preferences),
      genreGuidance: resolveGenreGuidance(project.genre),
      rhythmGuidance: resolveRhythmGuidance(project.lengthType),
    }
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
