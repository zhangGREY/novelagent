import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../src/lib/prisma'
import { registerAllPrompts } from '../src/prompts'
import { projectService } from '../src/services/ProjectService'
import { orchestrator } from '../src/services/NovelOrchestrator'
import { conceptRepository } from '../src/repositories/ConceptRepository'
import { chapterRepository } from '../src/repositories/ChapterRepository'
import { chapterSummaryRepository } from '../src/repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../src/repositories/StoryEventRepository'
import { characterStateRepository } from '../src/repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../src/repositories/ForeshadowingRepository'
import { temporalStateService } from '../src/services/TemporalStateService'
import { eventLogService } from '../src/services/EventLogService'
import { liveStateCacheService } from '../src/services/LiveStateCacheService'
import { snapshotService } from '../src/services/SnapshotService'
import { chapterVersionService } from '../src/services/ChapterVersionService'
import { contextBuilder } from '../src/services/ContextBuilder'
import { LLMConfig, llmConfigStore } from '../src/services/LLMConfigStore'
import { creativeAnalysisService, experienceEvaluationService, retrievalService, tensionCurveService, v25SeedDataService } from '../src/services/V25KnowledgeServices'
import { reactiveGenerationLoop, scenePlanner } from '../src/services/scene/V30SceneServices'
import { dashboardService } from '../src/services/DashboardService'
import { outlineGenerator } from '../src/services/OutlineGenerator'
import {
  ProjectStatus,
  ResetTargetStage,
  getAllowedActions,
  getAllowedTransitions,
  getResetTargets,
  isResetTargetStage,
} from '@novel-agent/shared'
import { AppError, ErrorCode } from '../src/utils/errors'
import { projectLock } from '../src/utils/projectLock'

const TEST_PREFIX = '__TEST__收尾验证__'
let originalLlmConfig: LLMConfig | null = null

async function cleanup() {
  await prisma.novelProject.deleteMany({
    where: {
      title: {
        startsWith: TEST_PREFIX,
      },
    },
  })
}

async function createTestProject(title: string) {
  return projectService.createProject({
    title: TEST_PREFIX + title,
    genre: '玄幻',
    style: '爽文',
    lengthType: 'long',
    userSeedPrompt: '自动化测试项目',
  })
}

async function buildProjectToOutline(title: string) {
  const project = await createTestProject(title)
  await orchestrator.generateConcepts(project.id)
  const concepts = await conceptRepository.findByProjectId(project.id)
  await orchestrator.selectConcept(project.id, concepts[0].id)
  await orchestrator.generateSetting(project.id)
  await orchestrator.generateCharacters(project.id)
  await orchestrator.generateOutline(project.id)
  return project
}

async function generateReviewPolishAccept(projectId: string, chapterNo: number) {
  await orchestrator.generateChapter(projectId, chapterNo)
  await orchestrator.reviewChapter(projectId, chapterNo)
  await orchestrator.polishChapter(projectId, chapterNo)
  return orchestrator.acceptChapter(projectId, chapterNo)
}

async function seedAcceptedChapter(projectId: string, chapterNo: number) {
  const chapter = await prisma.novelChapter.create({
    data: {
      projectId,
      chapterNo,
      title: `第${chapterNo}章 测试章节`,
      content: `第${chapterNo}章测试正文。林焱完成丹宗试炼，龙城伏笔继续推进。`,
      polishedContent: `第${chapterNo}章优化正文。林焱完成丹宗试炼，龙城伏笔继续推进。`,
      status: 'CHAPTER_POLISHED',
      wordCount: 2600,
    },
  })
  await chapterVersionService.createVersion({
    projectId,
    chapterId: chapter.id,
    chapterNo,
    versionType: 'GENERATED',
    title: chapter.title,
    content: chapter.content,
    changeReason: 'Test seed generated',
  })
  await chapterVersionService.createVersion({
    projectId,
    chapterId: chapter.id,
    chapterNo,
    versionType: 'POLISHED',
    title: chapter.title,
    content: chapter.polishedContent || chapter.content,
    changeReason: 'Test seed polished',
  })
  await prisma.novelProject.update({
    where: { id: projectId },
    data: { status: 'CHAPTER_POLISHED', currentStage: 'CHAPTER_POLISHED', lastGeneratedChapterNo: chapterNo },
  })
  return orchestrator.acceptChapter(projectId, chapterNo)
}

beforeAll(async () => {
  process.env.LLM_PROVIDER = 'mock'
  process.env.MOCK_LLM_DELAY_MS = '0'
  process.env.LOG_LEVEL = 'warn'
  registerAllPrompts()
  originalLlmConfig = await llmConfigStore.getActiveConfig()
  await llmConfigStore.setConfig({ provider: 'mock', model: 'mock-model' })
  await v25SeedDataService.seedDefaults()
  await cleanup()
})

afterAll(async () => {
  await cleanup()
  if (originalLlmConfig) await llmConfigStore.setConfig(originalLlmConfig)
  await prisma.$disconnect()
})

describe('NovelAgent V1.0 workflow', () => {
  it('runs the MVP flow and stores generated, reviewed, polished, and accepted data', async () => {
    const project = await buildProjectToOutline('v1-mvp')
    const outlines = await prisma.novelOutline.findMany({ where: { projectId: project.id } })
    expect(outlines).toHaveLength(30)

    const result = await generateReviewPolishAccept(project.id, 1)
    expect(result.pipelineResult?.errors).toEqual([])

    const updated = await prisma.novelProject.findUnique({ where: { id: project.id } })
    const chapter = await chapterRepository.findByProjectAndNo(project.id, 1)
    const review = chapter ? await prisma.chapterReview.findFirst({ where: { chapterId: chapter.id } }) : null
    const versions = await chapterVersionService.listVersions(project.id, 1)

    expect(updated?.status).toBe('READY_FOR_NEXT_CHAPTER')
    expect(updated?.lastGeneratedChapterNo).toBe(1)
    expect(updated?.lastAcceptedChapterNo).toBe(1)
    expect(chapter?.status).toBe('FINAL')
    expect(chapter?.finalContent).toContain('优化正文')
    expect(review?.overallScore).toBeGreaterThan(0)
    expect(versions.map(v => v.versionType).sort()).toEqual(['ACCEPTED', 'GENERATED', 'POLISHED'])
  })

  it('rejects invalid state operations with INVALID_PROJECT_STATE', async () => {
    const project = await createTestProject('invalid-state')

    await expect(orchestrator.generateSetting(project.id)).rejects.toMatchObject<AppError>({
      code: ErrorCode.INVALID_PROJECT_STATE,
      statusCode: 409,
    })
    await expect(orchestrator.polishChapter(project.id, 1)).rejects.toMatchObject<AppError>({
      code: ErrorCode.INVALID_PROJECT_STATE,
      statusCode: 409,
    })
    await expect(orchestrator.acceptChapter(project.id, 1)).rejects.toMatchObject<AppError>({
      code: ErrorCode.INVALID_PROJECT_STATE,
      statusCode: 409,
    })
  })

  it('exposes actions, target statuses, and reset targets from shared policy', () => {
    expect(getAllowedActions(ProjectStatus.READY_FOR_NEXT_CHAPTER)).toContain('generateNextChapter')
    expect(getAllowedTransitions(ProjectStatus.READY_FOR_NEXT_CHAPTER)).toEqual([
      ProjectStatus.CHAPTER_GENERATING,
      ProjectStatus.BATCH_GENERATING,
      ProjectStatus.FAILED,
    ])
    expect(getResetTargets()).toEqual([
      ProjectStatus.INIT,
      ProjectStatus.CONCEPT_GENERATED,
      ProjectStatus.CONCEPT_SELECTED,
      ProjectStatus.SETTING_GENERATED,
      ProjectStatus.CHARACTER_GENERATED,
      ProjectStatus.OUTLINE_GENERATED,
    ])
    expect(isResetTargetStage('OUTLINE_GENERATED')).toBe(true)
    expect(isResetTargetStage('NOT_A_STAGE')).toBe(false)
  })
})

describe('NovelAgent V1.5 continuation and memory pipeline', () => {
  it('creates summaries, events, character states, foreshadowing, and a stepwise next chapter', async () => {
    const project = await buildProjectToOutline('v15-continuation')
    await generateReviewPolishAccept(project.id, 1)

    const summaries = await chapterSummaryRepository.findByProject(project.id)
    const events = await storyEventRepository.findByProject(project.id)
    const states = await characterStateRepository.findLatestStates(project.id)
    const foreshadowing = await foreshadowingRepository.findByProject(project.id)

    expect(summaries.length).toBeGreaterThan(0)
    expect(events.length).toBeGreaterThan(0)
    expect(states.length).toBeGreaterThan(0)
    expect(foreshadowing.length).toBeGreaterThan(0)

    const nextChapter = await orchestrator.generateNextChapter(project.id)
    const updated = await prisma.novelProject.findUnique({ where: { id: project.id } })

    expect(nextChapter?.chapterNo).toBe(2)
    // generateNextChapter auto-reviews + polishes, so status is CHAPTER_POLISHED
    expect(nextChapter?.status).toBe('CHAPTER_POLISHED')
    expect(updated?.status).toBe('CHAPTER_POLISHED')
    expect(updated?.lastGeneratedChapterNo).toBe(2)
    expect(updated?.lastAcceptedChapterNo).toBe(1)
  })

  it('batch generates and accepts multiple chapters in mock mode', async () => {
    const project = await buildProjectToOutline('v15-batch')
    await generateReviewPolishAccept(project.id, 1)

    const chapters = await orchestrator.batchGenerateChapters(project.id, 3, true)
    const updated = await prisma.novelProject.findUnique({ where: { id: project.id } })
    const accepted = await prisma.novelChapter.findMany({ where: { projectId: project.id, status: 'FINAL' } })

    expect(chapters).toHaveLength(3)
    expect(updated?.status).toBe('READY_FOR_NEXT_CHAPTER')
    expect(updated?.lastAcceptedChapterNo).toBe(4)
    expect(accepted.map(c => c.chapterNo).sort((a, b) => a - b)).toEqual([1, 2, 3, 4])
  })
})

describe('Safe project stage reset', () => {
  it('rejects a concurrent reset while the same project is locked', async () => {
    const project = await buildProjectToOutline('project-busy')
    let unblock!: () => void
    const blocked = new Promise<void>((resolve) => {
      unblock = resolve
    })

    const active = projectLock.runExclusive(project.id, 'test-operation', async () => {
      await blocked
    })

    await expect(
      orchestrator.resetToStage(project.id, ProjectStatus.CONCEPT_GENERATED),
    ).rejects.toMatchObject<AppError>({
      code: ErrorCode.PROJECT_BUSY,
      statusCode: 409,
    })

    unblock()
    await active
  })

  it('rejects an unknown target without deleting project data', async () => {
    const project = await buildProjectToOutline('reset-invalid-target')
    await generateReviewPolishAccept(project.id, 1)

    const before = await prisma.novelProject.findUnique({
      where: { id: project.id },
      include: { concepts: true, outlines: true, chapters: true },
    })

    await expect(
      orchestrator.resetToStage(project.id, 'NOT_A_STAGE' as ResetTargetStage),
    ).rejects.toMatchObject<AppError>({
      code: ErrorCode.VALIDATION_ERROR,
      statusCode: 400,
    })

    const after = await prisma.novelProject.findUnique({
      where: { id: project.id },
      include: { concepts: true, outlines: true, chapters: true },
    })

    expect(after?.status).toBe(before?.status)
    expect(after?.concepts).toHaveLength(before?.concepts.length || 0)
    expect(after?.outlines).toHaveLength(before?.outlines.length || 0)
    expect(after?.chapters).toHaveLength(before?.chapters.length || 0)
  })

  it('resets to CONCEPT_GENERATED while preserving concepts and clearing downstream data', async () => {
    const project = await buildProjectToOutline('reset-concepts')
    await generateReviewPolishAccept(project.id, 1)

    const reset = await orchestrator.resetToStage(project.id, ProjectStatus.CONCEPT_GENERATED)
    const stored = await prisma.novelProject.findUnique({
      where: { id: project.id },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: true,
        chapters: true,
      },
    })

    expect(reset?.status).toBe(ProjectStatus.CONCEPT_GENERATED)
    expect(stored?.concepts.length).toBeGreaterThan(0)
    expect(stored?.selectedConceptId).toBeNull()
    expect(stored?.worldSetting).toBeNull()
    expect(stored?.characters).toHaveLength(0)
    expect(stored?.outlines).toHaveLength(0)
    expect(stored?.chapters).toHaveLength(0)
    expect(stored?.lastGeneratedChapterNo).toBeNull()
    expect(stored?.lastAcceptedChapterNo).toBeNull()
  })

  it('resets to OUTLINE_GENERATED while preserving planning data and clearing chapter layers', async () => {
    const project = await buildProjectToOutline('reset-outline')
    await generateReviewPolishAccept(project.id, 1)

    await orchestrator.resetToStage(project.id, ProjectStatus.OUTLINE_GENERATED)
    const stored = await prisma.novelProject.findUnique({
      where: { id: project.id },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: true,
        chapters: true,
      },
    })

    expect(stored?.status).toBe(ProjectStatus.OUTLINE_GENERATED)
    expect(stored?.concepts.length).toBeGreaterThan(0)
    expect(stored?.worldSetting).toBeTruthy()
    expect(stored?.characters.length).toBeGreaterThan(0)
    expect(stored?.outlines.length).toBeGreaterThan(0)
    expect(stored?.chapters).toHaveLength(0)
    expect(stored?.lastGeneratedChapterNo).toBeNull()
    expect(stored?.lastAcceptedChapterNo).toBeNull()
  })
})

describe('Post-processing retry safety', () => {
  it('retries a failed post-process and returns the project to READY_FOR_NEXT_CHAPTER', async () => {
    const project = await buildProjectToOutline('retry-post-process')
    await seedAcceptedChapter(project.id, 1)
    await prisma.novelProject.update({
      where: { id: project.id },
      data: {
        status: ProjectStatus.CHAPTER_POST_PROCESSING_FAILED,
        currentStage: ProjectStatus.CHAPTER_POST_PROCESSING_FAILED,
      },
    })

    const result = await orchestrator.retryPostProcess(project.id, 1)
    const stored = await prisma.novelProject.findUnique({ where: { id: project.id } })

    expect(result.pipelineResult.errors).toEqual([])
    expect(stored?.status).toBe(ProjectStatus.READY_FOR_NEXT_CHAPTER)
  })

  it('rejects a concurrent post-process retry for the same project', async () => {
    const project = await createTestProject('retry-post-process-busy')
    await prisma.novelProject.update({
      where: { id: project.id },
      data: {
        status: ProjectStatus.CHAPTER_POST_PROCESSING_FAILED,
        currentStage: ProjectStatus.CHAPTER_POST_PROCESSING_FAILED,
      },
    })

    let unblock!: () => void
    const blocked = new Promise<void>((resolve) => {
      unblock = resolve
    })
    const active = projectLock.runExclusive(project.id, 'test-operation', async () => {
      await blocked
    })

    await expect(
      orchestrator.retryPostProcess(project.id, 1),
    ).rejects.toMatchObject<AppError>({
      code: ErrorCode.PROJECT_BUSY,
      statusCode: 409,
    })

    unblock()
    await active
  })
})

describe('NovelAgent V2.0 memory, snapshots, versions, and context', () => {
  it('updates temporal state, event logs, live cache, and snapshots through chapter 5', async () => {
    const project = await buildProjectToOutline('v20-snapshot')

    for (let chapterNo = 1; chapterNo <= 5; chapterNo++) await seedAcceptedChapter(project.id, chapterNo)

    const temporalState = await temporalStateService.getByProjectId(project.id)
    const eventLogs = await eventLogService.listByProject(project.id)
    const cache = await liveStateCacheService.get(project.id)
    const snapshots = await snapshotService.listByProject(project.id)
    const chapter4Snapshots = snapshots.filter(s => s.chapterNo === 4 && s.snapshotType === 'AUTO_CHAPTER_INTERVAL')
    const chapter5Snapshots = snapshots.filter(s => s.chapterNo === 5 && s.snapshotType === 'AUTO_CHAPTER_INTERVAL')

    expect(temporalState?.currentChapterNo).toBe(5)
    expect(eventLogs.length).toBeGreaterThanOrEqual(5)
    expect(cache?.cacheData.activeCharacters.length).toBeGreaterThan(0)
    expect(chapter4Snapshots).toHaveLength(0)
    expect(chapter5Snapshots).toHaveLength(1)
  })

  it('restores a chapter version and records RESTORED history', async () => {
    const project = await buildProjectToOutline('v20-restore')
    await generateReviewPolishAccept(project.id, 1)

    const versions = await chapterVersionService.listVersions(project.id, 1)
    const generated = versions.find(v => v.versionType === 'GENERATED')
    expect(generated).toBeTruthy()

    await chapterVersionService.restoreVersion(project.id, 1, generated!.id)
    const restoredChapter = await chapterRepository.findByProjectAndNo(project.id, 1)
    const afterRestoreVersions = await chapterVersionService.listVersions(project.id, 1)

    expect(restoredChapter?.finalContent).toBe(generated?.content)
    expect(afterRestoreVersions.some(v => v.versionType === 'RESTORED')).toBe(true)
  })

  it('builds V2 context with temporal state, event logs, summaries, states, foreshadowing, and snapshots', async () => {
    const project = await buildProjectToOutline('v20-context')
    for (let chapterNo = 1; chapterNo <= 5; chapterNo++) await seedAcceptedChapter(project.id, chapterNo)

    const ctx = await contextBuilder.buildChapterContextV2({ projectId: project.id, chapterNo: 6 })

    expect(ctx.contextMeta.builderVersion).toBe('2.0')
    expect(ctx.temporalState?.currentChapterNo).toBe(5)
    expect(ctx.latestSnapshot?.chapterNo).toBe(5)
    expect(ctx.recentChapterSummaries.length).toBeGreaterThan(0)
    expect(ctx.importantEvents.length).toBeGreaterThan(0)
    expect(ctx.characterStates.length).toBeGreaterThan(0)
    expect(ctx.activeForeshadowing.length).toBeGreaterThan(0)
  })

  it('can complete a 30 chapter mock long-run without losing state', async () => {
    const project = await buildProjectToOutline('v20-30chapters')

    for (let chapterNo = 1; chapterNo <= 30; chapterNo++) await seedAcceptedChapter(project.id, chapterNo)

    const updated = await prisma.novelProject.findUnique({ where: { id: project.id } })
    const temporalState = await temporalStateService.getByProjectId(project.id)
    const snapshots = await snapshotService.listByProject(project.id)
    const chapters = await prisma.novelChapter.findMany({ where: { projectId: project.id, status: 'FINAL' } })
    const eventLogs = await eventLogService.listByProject(project.id, { limit: 200 })

    expect(updated?.status).toBe('READY_FOR_NEXT_CHAPTER')
    expect(updated?.lastAcceptedChapterNo).toBe(30)
    expect(temporalState?.currentChapterNo).toBe(30)
    expect(chapters).toHaveLength(30)
    expect(snapshots.filter(s => s.snapshotType === 'AUTO_CHAPTER_INTERVAL').map(s => s.chapterNo)).toEqual([5, 10, 15, 20, 25, 30])
    expect(eventLogs.length).toBeGreaterThanOrEqual(30)
  })
})

describe('NovelAgent V2.5 knowledge and experience layer', () => {
  it('seeds default knowledge, rules, templates, style corpus, and experience rules idempotently', async () => {
    const first = await v25SeedDataService.seedDefaults()
    const second = await v25SeedDataService.seedDefaults()

    expect(second).toEqual(first)
    expect(second.knowledge).toBeGreaterThan(0)
    expect(second.genreRules).toBeGreaterThan(0)
    expect(second.templates).toBeGreaterThan(0)
    expect(second.experienceRules).toBeGreaterThan(0)
    expect(second.styleCorpus).toBeGreaterThan(0)
  })

  it('builds V2.5 context with retrieval results and tension analysis', async () => {
    const project = await buildProjectToOutline('v25-context')
    await generateReviewPolishAccept(project.id, 1)

    const retrieval = await retrievalService.retrieveForChapterGeneration({ projectId: project.id, chapterNo: 2 })
    const ctx = await contextBuilder.buildChapterContextV25({ projectId: project.id, chapterNo: 2 })

    expect(retrieval.retrievalMeta.resultCount).toBeGreaterThan(0)
    expect(ctx.contextMeta.builderVersion).toBe('2.5')
    expect(ctx.genreRules.length).toBeGreaterThan(0)
    expect(ctx.writingTemplates.length).toBeGreaterThan(0)
    expect(ctx.experienceRules.length).toBeGreaterThan(0)
    expect(ctx.retrievalMeta.resultCount).toBeGreaterThan(0)
  })

  it('creates experience evaluation, tension curve point, and creative analysis report', async () => {
    const project = await buildProjectToOutline('v25-evaluation')
    await generateReviewPolishAccept(project.id, 1)

    const evaluation = await experienceEvaluationService.getByChapter(project.id, 1)
    const tension = await tensionCurveService.listByProject(project.id)
    const analysis = await creativeAnalysisService.generate(project.id)

    expect(evaluation?.overallScore).toBeGreaterThan(0)
    expect(evaluation?.coolPointScore).toBeGreaterThan(0)
    expect(tension).toHaveLength(1)
    expect(tension[0].overallTension).toBeGreaterThan(0)
    expect(analysis.summary).toBeTruthy()
    expect(Array.isArray(analysis.nextChapterSuggestions)).toBe(true)
  })

  it('uses V2.5 knowledge context for review and polish prompts', async () => {
    const project = await buildProjectToOutline('v25-review-polish')
    await generateReviewPolishAccept(project.id, 1)

    const logs = await prisma.aiGenerationLog.findMany({ where: { projectId: project.id } })
    const stages = logs.map(log => log.stage)

    expect(stages).toContain('review_v25')
    expect(stages).toContain('polish_v25')
  })
})

describe('Longform dashboard aggregation', () => {
  it('returns a clear next action for a new project', async () => {
    const project = await createTestProject('dashboard-empty')
    const dashboard = await dashboardService.getProjectDashboard(project.id)

    expect(dashboard.project.id).toBe(project.id)
    expect(dashboard.project.workflowMode).toBe('QUALITY')
    expect(dashboard.model.ready).toBe(true)
    expect(dashboard.nextAction.type).toBe('GENERATE_CONCEPTS')
    expect(dashboard.longformProgress.targetChapterCount).toBe(500)
    expect(dashboard.memoryHealth.postProcessStatus).toBe('EMPTY')
  })

  it('summarizes memory health and next chapter after accepting a chapter', async () => {
    const project = await buildProjectToOutline('dashboard-accepted')
    await generateReviewPolishAccept(project.id, 1)

    const dashboard = await dashboardService.getProjectDashboard(project.id)

    expect(dashboard.nextAction.type).toBe('GENERATE_NEXT_CHAPTER')
    expect(dashboard.longformProgress.acceptedChapterNo).toBe(1)
    expect(dashboard.memoryHealth.summaryCount).toBeGreaterThan(0)
    expect(dashboard.memoryHealth.eventCount).toBeGreaterThan(0)
    expect(dashboard.memoryHealth.hasLiveStateCache).toBe(true)
    expect(dashboard.generationMode.chapterNo).toBeGreaterThanOrEqual(1)
  })

  it('recovers a failed project when the latest chapter can still continue', async () => {
    const project = await buildProjectToOutline('dashboard-recover-generated')
    await orchestrator.generateChapter(project.id, 1)
    await prisma.novelProject.update({
      where: { id: project.id },
      data: { status: 'FAILED', currentStage: 'FAILED' },
    })

    const failedDashboard = await dashboardService.getProjectDashboard(project.id)
    expect(failedDashboard.nextAction.type).toBe('RECOVER_WORKFLOW_STATE')
    expect(failedDashboard.risks.some(risk => risk.title === '流程状态不一致')).toBe(true)

    const recovery = await projectService.recoverWorkflowState(project.id)
    expect(recovery.inferredStatus).toBe('CHAPTER_GENERATED')
    expect(recovery.chapterNo).toBe(1)

    await orchestrator.reviewChapter(project.id, 1)
    const recovered = await prisma.novelProject.findUnique({ where: { id: project.id } })
    expect(recovered?.status).toBe('CHAPTER_REVIEWED')
  })

  it('infers recoverable failed workflow states from reviewed, polished, and final chapters', async () => {
    const reviewedProject = await createTestProject('recover-reviewed')
    const reviewedChapter = await prisma.novelChapter.create({
      data: { projectId: reviewedProject.id, chapterNo: 1, title: 'Reviewed', content: 'content', status: 'CHAPTER_GENERATED' },
    })
    await prisma.chapterReview.create({
      data: { projectId: reviewedProject.id, chapterId: reviewedChapter.id, overallScore: 80 },
    })
    await prisma.novelProject.update({ where: { id: reviewedProject.id }, data: { status: 'FAILED', currentStage: 'FAILED' } })
    expect((await projectService.recoverWorkflowState(reviewedProject.id)).inferredStatus).toBe('CHAPTER_REVIEWED')

    const polishedProject = await createTestProject('recover-polished')
    await prisma.novelChapter.create({
      data: { projectId: polishedProject.id, chapterNo: 1, title: 'Polished', content: 'content', polishedContent: 'polished', status: 'CHAPTER_REVIEWED' },
    })
    await prisma.novelProject.update({ where: { id: polishedProject.id }, data: { status: 'FAILED', currentStage: 'FAILED' } })
    expect((await projectService.recoverWorkflowState(polishedProject.id)).inferredStatus).toBe('CHAPTER_POLISHED')

    const finalProject = await createTestProject('recover-final')
    await prisma.novelChapter.create({
      data: { projectId: finalProject.id, chapterNo: 1, title: 'Final', content: 'content', finalContent: 'final', status: 'FINAL' },
    })
    await prisma.chapterSummary.create({
      data: { projectId: finalProject.id, chapterNo: 1, title: 'summary', summary: 'accepted chapter memory' },
    })
    await prisma.novelProject.update({ where: { id: finalProject.id }, data: { status: 'FAILED', currentStage: 'FAILED' } })
    expect((await projectService.recoverWorkflowState(finalProject.id)).inferredStatus).toBe('READY_FOR_NEXT_CHAPTER')
  })
})

describe('Longform outline extension', () => {
  it('extends outlines beyond the initial 30 chapters and unlocks the next chapter', async () => {
    const project = await buildProjectToOutline('outline-extension')
    const before = await prisma.novelOutline.findMany({ where: { projectId: project.id }, orderBy: { chapterNo: 'asc' } })
    expect(before.length).toBeGreaterThanOrEqual(30)

    const extended = await outlineGenerator.extend(project.id, { count: 30 })
    const after = await prisma.novelOutline.findMany({ where: { projectId: project.id }, orderBy: { chapterNo: 'asc' } })
    const chapter31 = after.find(outline => outline.chapterNo === 31)

    expect(extended[0].chapterNo).toBe(31)
    expect(after.length).toBeGreaterThanOrEqual(60)
    expect(chapter31?.conflict).toBeTruthy()
    expect(chapter31?.foreshadowing).toBeTruthy()
    expect(chapter31?.hook).toBeTruthy()

    await prisma.novelProject.update({
      where: { id: project.id },
      data: { status: 'READY_FOR_NEXT_CHAPTER', currentStage: 'READY_FOR_NEXT_CHAPTER', lastAcceptedChapterNo: 30 },
    })
    const dashboard = await dashboardService.getProjectDashboard(project.id)
    expect(dashboard.nextAction.type).toBe('GENERATE_NEXT_CHAPTER')
    expect(dashboard.generationMode.chapterNo).toBe(31)
  })
})

describe('NovelAgent V3.0 scene-level reactive generation', () => {
  it('plans scenes and runs the full scene loop into a composed chapter', async () => {
    const project = await buildProjectToOutline('v30-scene-loop')

    const plans = await scenePlanner.planChapter({ projectId: project.id, chapterNo: 1, forceRegenerate: true })
    expect(plans.length).toBeGreaterThanOrEqual(3)
    expect(plans.length).toBeLessThanOrEqual(7)

    const result = await reactiveGenerationLoop.generateChapterByScenes({
      projectId: project.id,
      chapterNo: 1,
      options: { forceReplan: false, autoCompose: true },
    })

    const [drafts, validations, patches, composition, chapter, loopRun] = await Promise.all([
      prisma.sceneDraft.findMany({ where: { projectId: project.id, chapterNo: 1 } }),
      prisma.sceneValidation.findMany({ where: { projectId: project.id, chapterNo: 1 } }),
      prisma.sceneStatePatch.findMany({ where: { projectId: project.id, chapterNo: 1 } }),
      prisma.chapterComposition.findFirst({ where: { projectId: project.id, chapterNo: 1 } }),
      chapterRepository.findByProjectAndNo(project.id, 1),
      prisma.sceneLoopRun.findUnique({ where: { id: result.loopRunId } }),
    ])

    expect(result.status).toBe('COMPLETED')
    expect(result.sceneCount).toBe(plans.length)
    expect(drafts).toHaveLength(plans.length)
    expect(validations.length).toBeGreaterThanOrEqual(plans.length)
    expect(patches).toHaveLength(plans.length)
    expect(composition?.composedContent).toContain('林焱')
    expect(chapter?.status).toBe('CHAPTER_GENERATED')
    expect(loopRun?.completedScenes).toBe(plans.length)
  })

  it('generates a scene-mode chapter through the orchestrator entrypoint', async () => {
    const project = await buildProjectToOutline('v30-orchestrator-scene-mode')
    const result = await orchestrator.generateChapter(project.id, 1, { mode: 'scene' }) as any

    const [chapter, plans, loopRun] = await Promise.all([
      chapterRepository.findByProjectAndNo(project.id, 1),
      prisma.scenePlan.findMany({ where: { projectId: project.id, chapterNo: 1 } }),
      prisma.sceneLoopRun.findUnique({ where: { id: result.sceneResult.loopRunId } }),
    ])

    expect(result.sceneResult.status).toBe('COMPLETED')
    expect(chapter?.status).toBe('CHAPTER_GENERATED')
    expect(plans.length).toBeGreaterThanOrEqual(3)
    expect(loopRun?.status).toBe('COMPLETED')
  })

  it('keeps the normal chapter mode available after adding scene mode', async () => {
    const project = await buildProjectToOutline('v30-chapter-mode')
    await orchestrator.generateChapter(project.id, 1)
    const chapter = await chapterRepository.findByProjectAndNo(project.id, 1)
    const scenePlans = await prisma.scenePlan.findMany({ where: { projectId: project.id, chapterNo: 1 } })

    expect(chapter?.status).toBe('CHAPTER_GENERATED')
    expect(scenePlans).toHaveLength(0)
  })
})

describe('TemporalState protection', () => {
  it('blocks TemporalState regression when older chapter attempts to update after newer chapter', async () => {
    const project = await buildProjectToOutline('temporal-protection')
    // Accept chapter 1 first
    await generateReviewPolishAccept(project.id, 1)

    // Get initial TemporalState - should be at chapter 1
    const state1 = await temporalStateService.getByProjectId(project.id)
    expect(state1?.currentChapterNo).toBe(1)

    // Accept chapter 2
    await generateReviewPolishAccept(project.id, 2)
    const state2 = await temporalStateService.getByProjectId(project.id)
    expect(state2?.currentChapterNo).toBe(2)

    // Now attempt to update TemporalState with chapter 1 (older chapter)
    // This should be blocked by the protection mechanism
    await temporalStateService.updateAfterChapterAccepted({
      projectId: project.id,
      chapterNo: 1,
      chapterSummary: { summary: 'Old chapter summary' },
      eventLogs: [],
      characterStates: [],
      foreshadowingItems: [],
    })

    // TemporalState should still be at chapter 2 (not regressed to 1)
    const stateAfterBlocked = await temporalStateService.getByProjectId(project.id)
    expect(stateAfterBlocked?.currentChapterNo).toBe(2)

    // Accept chapter 3 should still work (protection allows forward progression)
    await generateReviewPolishAccept(project.id, 3)
    const state3 = await temporalStateService.getByProjectId(project.id)
    expect(state3?.currentChapterNo).toBe(3)
  })
})
