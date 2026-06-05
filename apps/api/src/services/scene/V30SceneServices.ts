import { prisma } from '../../lib/prisma'
import { promptService } from '../PromptService'
import { llmClient } from '../LLMClient'
import { contextBuilder } from '../ContextBuilder'
import { chapterRepository } from '../../repositories/ChapterRepository'
import { outlineRepository } from '../../repositories/OutlineRepository'
import { projectRepository } from '../../repositories/ProjectRepository'
import { aiLogRepository } from '../../repositories/AiGenerationLogRepository'
import { chapterVersionService } from '../ChapterVersionService'
import { liveStateCacheService } from '../LiveStateCacheService'
import { parseAndFixJson } from '../../utils/jsonParser'
import { AppError, ErrorCode } from '../../utils/errors'
import { logger } from '../../utils/logger'

function json(value: any) {
  return value === undefined || value === null ? undefined : JSON.stringify(value)
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback
  try { return JSON.parse(value) as T } catch { return fallback }
}

function wordCount(text: string) {
  return text.replace(/\s+/g, '').length
}

async function generateJson(input: { projectId: string; stage: string; prompt: string; fallback: any }) {
  const result = await llmClient.generate({ stage: input.stage, prompt: input.prompt })
  const parsed = parseAndFixJson(result.rawText)
  const data = parsed.success ? parsed.parsed as any : input.fallback
  await aiLogRepository.create({
    projectId: input.projectId,
    stage: input.stage,
    prompt: input.prompt,
    rawResponse: result.rawText,
    parsedResult: JSON.stringify(data),
    success: parsed.success,
    errorMessage: parsed.success ? undefined : 'JSON parse failed; fallback used',
    modelName: result.modelName,
    provider: result.provider,
    durationMs: result.durationMs,
  })
  return { data, rawResponse: result.rawText }
}

export class ScenePlanner {
  async planChapter(input: { projectId: string; chapterNo: number; forceRegenerate?: boolean }) {
    const existing = await prisma.scenePlan.findMany({
      where: { projectId: input.projectId, chapterNo: input.chapterNo },
      orderBy: { sceneNo: 'asc' },
    })
    if (existing.length > 0 && !input.forceRegenerate) return existing

    if (input.forceRegenerate) {
      await prisma.scenePlan.deleteMany({ where: { projectId: input.projectId, chapterNo: input.chapterNo } })
    }

    const ctx = await contextBuilder.buildChapterContextV25({ projectId: input.projectId, chapterNo: input.chapterNo })
    const outline = await outlineRepository.findByChapterNo(input.projectId, input.chapterNo)
    const prompt = promptService.render('scene_plan', {
      chapterContext: JSON.stringify({ ...ctx, currentOutline: outline }, null, 2),
    })
    const fallback = {
      scenes: [
        { sceneNo: 1, sceneTitle: '开场压力', sceneType: 'SETUP', sceneGoal: '建立目标和压力', tensionTarget: 60, coolPointTarget: 50 },
        { sceneNo: 2, sceneTitle: '核心冲突', sceneType: 'CONFLICT', sceneGoal: '推进正面对抗', tensionTarget: 78, coolPointTarget: 70 },
        { sceneNo: 3, sceneTitle: '爽点钩子', sceneType: 'COOL_POINT', sceneGoal: '完成反击并留下钩子', tensionTarget: 86, coolPointTarget: 90 },
      ],
    }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_plan', prompt, fallback })
    const scenes = Array.isArray(data.scenes) ? data.scenes.slice(0, 7) : fallback.scenes
    const normalized = scenes.length >= 3 ? scenes : fallback.scenes

    const created = []
    for (const scene of normalized) {
      const sceneNo: number = Number(scene.sceneNo || created.length + 1)
      created.push(await prisma.scenePlan.create({
        data: {
          projectId: input.projectId,
          chapterNo: input.chapterNo,
          outlineId: outline?.id,
          sceneNo,
          sceneTitle: scene.sceneTitle || `场景 ${sceneNo}`,
          sceneType: scene.sceneType || 'CONFLICT',
          sceneGoal: scene.sceneGoal || '推进章节目标',
          location: scene.location,
          characters: json(scene.characters),
          conflict: scene.conflict,
          tensionTarget: Number(scene.tensionTarget || 60),
          coolPointTarget: Number(scene.coolPointTarget || 60),
          hookRequirement: scene.hookRequirement,
          requiredEvents: json(scene.requiredEvents),
          requiredStateChanges: json(scene.requiredStateChanges),
          relatedTemplates: json(scene.relatedTemplates),
          relatedForeshadowing: json(scene.relatedForeshadowing),
          rawResponse,
        },
      }))
    }
    return created
  }
}

export class SceneContextBuilder {
  async buildSceneContext(input: { projectId: string; chapterNo: number; sceneNo: number }) {
    const [project, chapterContext, scenePlan, priorDrafts, priorPatches] = await Promise.all([
      projectRepository.findById(input.projectId),
      contextBuilder.buildChapterContextV25({ projectId: input.projectId, chapterNo: input.chapterNo }),
      prisma.scenePlan.findUnique({ where: { projectId_chapterNo_sceneNo: input } }),
      prisma.sceneDraft.findMany({ where: { projectId: input.projectId, chapterNo: input.chapterNo, sceneNo: { lt: input.sceneNo } }, orderBy: { sceneNo: 'asc' } }),
      prisma.sceneStatePatch.findMany({ where: { projectId: input.projectId, chapterNo: input.chapterNo }, orderBy: { sceneNo: 'asc' } }),
    ])
    if (!scenePlan) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene plan not found', 404)
    return {
      project: project ? { id: project.id, title: project.title, genre: project.genre, style: project.style } : null,
      chapterContext,
      scenePlan: {
        ...scenePlan,
        characters: parseJson(scenePlan.characters, []),
        requiredEvents: parseJson(scenePlan.requiredEvents, []),
        requiredStateChanges: parseJson(scenePlan.requiredStateChanges, []),
        relatedTemplates: parseJson(scenePlan.relatedTemplates, []),
        relatedForeshadowing: parseJson(scenePlan.relatedForeshadowing, []),
      },
      previousSceneSummaries: priorDrafts.map(draft => ({ sceneNo: draft.sceneNo, excerpt: draft.content.slice(0, 240) })),
      priorStatePatches: priorPatches,
    }
  }
}

export class SceneWriter {
  async writeScene(input: { projectId: string; chapterNo: number; scenePlanId: string }) {
    const plan = await prisma.scenePlan.findUnique({ where: { id: input.scenePlanId } })
    if (!plan) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene plan not found', 404)
    await prisma.scenePlan.update({ where: { id: plan.id }, data: { status: 'GENERATING' } })
    const ctx = await sceneContextBuilder.buildSceneContext({ projectId: input.projectId, chapterNo: input.chapterNo, sceneNo: plan.sceneNo })
    const prompt = promptService.render('scene_write', { sceneContext: JSON.stringify(ctx, null, 2) })
    const fallback = { content: `${plan.sceneTitle}\n\n本场景围绕${plan.sceneGoal}展开，冲突逐步升级，并在结尾留下新的期待。`, usedTemplates: [], usedRules: [], wordCount: 120 }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_write', prompt, fallback })
    const content = data.content || fallback.content
    const draft = await prisma.sceneDraft.create({
      data: {
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        scenePlanId: plan.id,
        sceneNo: plan.sceneNo,
        content,
        wordCount: Number(data.wordCount || wordCount(content)),
        usedContext: json({ contextMeta: ctx.chapterContext?.contextMeta, scenePlan: ctx.scenePlan }),
        usedTemplates: json(data.usedTemplates),
        usedRules: json(data.usedRules),
        rawResponse,
      },
    })
    await prisma.scenePlan.update({ where: { id: plan.id }, data: { status: 'GENERATED' } })
    return draft
  }
}

export class SceneValidator {
  async validateScene(input: { projectId: string; chapterNo: number; sceneDraftId: string }) {
    const draft = await prisma.sceneDraft.findUnique({ where: { id: input.sceneDraftId }, include: { scenePlan: true } })
    if (!draft) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene draft not found', 404)
    await prisma.scenePlan.update({ where: { id: draft.scenePlanId }, data: { status: 'VALIDATING' } })
    const ctx = await sceneContextBuilder.buildSceneContext({ projectId: input.projectId, chapterNo: input.chapterNo, sceneNo: draft.sceneNo })
    const prompt = promptService.render('scene_validate', { sceneContext: JSON.stringify({ ...ctx, draftContent: draft.content }, null, 2) })
    const fallback = { overallScore: 80, goalAchieved: true, consistencyScore: 80, characterScore: 80, conflictScore: 80, rhythmScore: 80, tensionScore: 80, hookScore: 80, problems: [], suggestions: [], needsRepair: false, repairInstructions: '' }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_validate', prompt, fallback })
    const overallScore = Number(data.overallScore || 0)
    const needsRepair = Boolean(data.needsRepair) || overallScore < 75 || data.goalAchieved === false
    const validation = await prisma.sceneValidation.create({
      data: {
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        scenePlanId: draft.scenePlanId,
        sceneDraftId: draft.id,
        overallScore,
        goalAchieved: Boolean(data.goalAchieved),
        consistencyScore: Number(data.consistencyScore || 0),
        characterScore: Number(data.characterScore || 0),
        conflictScore: Number(data.conflictScore || 0),
        rhythmScore: Number(data.rhythmScore || 0),
        tensionScore: Number(data.tensionScore || 0),
        hookScore: Number(data.hookScore || 0),
        problems: json(data.problems),
        suggestions: json(data.suggestions),
        needsRepair,
        repairInstructions: data.repairInstructions,
        rawResponse,
      },
    })
    await prisma.scenePlan.update({ where: { id: draft.scenePlanId }, data: { status: needsRepair ? 'VALIDATED' : 'VALIDATED' } })
    return validation
  }
}

export class SceneRepairEngine {
  async repairScene(input: { projectId: string; chapterNo: number; sceneDraftId: string; validationId: string; maxRounds?: number }) {
    const [draft, validation] = await Promise.all([
      prisma.sceneDraft.findUnique({ where: { id: input.sceneDraftId }, include: { scenePlan: true } }),
      prisma.sceneValidation.findUnique({ where: { id: input.validationId } }),
    ])
    if (!draft || !validation) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene draft or validation not found', 404)
    await prisma.scenePlan.update({ where: { id: draft.scenePlanId }, data: { status: 'REPAIRING' } })
    const repairRound = await prisma.sceneRepair.count({ where: { sceneDraftId: draft.id } }) + 1
    const prompt = promptService.render('scene_repair', {
      repairContext: JSON.stringify({ plan: draft.scenePlan, beforeContent: draft.content, validation }, null, 2),
    })
    const fallback = { afterContent: draft.content, repairResult: { fixedProblems: [], notes: 'No repair fallback.' } }
    const { data } = await generateJson({ projectId: input.projectId, stage: 'scene_repair', prompt, fallback })
    const afterContent = data.afterContent || draft.content
    await prisma.sceneRepair.create({
      data: {
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        scenePlanId: draft.scenePlanId,
        sceneDraftId: draft.id,
        repairRound,
        beforeContent: draft.content,
        afterContent,
        repairReason: validation.repairInstructions || 'Scene validation requested repair',
        repairResult: json(data.repairResult),
      },
    })
    const updated = await prisma.sceneDraft.update({
      where: { id: draft.id },
      data: { content: afterContent, wordCount: wordCount(afterContent), status: 'REPAIRED' },
    })
    await prisma.scenePlan.update({ where: { id: draft.scenePlanId }, data: { status: 'REPAIRED' } })
    return updated
  }
}

export class SceneStateUpdater {
  async extractPatch(input: { projectId: string; chapterNo: number; sceneDraftId: string }) {
    const draft = await prisma.sceneDraft.findUnique({ where: { id: input.sceneDraftId }, include: { scenePlan: true } })
    if (!draft) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene draft not found', 404)
    const prompt = promptService.render('scene_state_patch', { sceneContext: JSON.stringify({ plan: draft.scenePlan, content: draft.content }, null, 2) })
    const fallback = { characterChanges: [], locationChanges: [], conflictChanges: [], foreshadowingChanges: [], itemChanges: [], powerChanges: [], relationshipChanges: [], eventCandidates: [] }
    const { data } = await generateJson({ projectId: input.projectId, stage: 'scene_state_patch', prompt, fallback })
    return prisma.sceneStatePatch.create({
      data: {
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        sceneNo: draft.sceneNo,
        sceneDraftId: draft.id,
        characterChanges: json(data.characterChanges),
        locationChanges: json(data.locationChanges),
        conflictChanges: json(data.conflictChanges),
        foreshadowingChanges: json(data.foreshadowingChanges),
        itemChanges: json(data.itemChanges),
        powerChanges: json(data.powerChanges),
        relationshipChanges: json(data.relationshipChanges),
        eventCandidates: json(data.eventCandidates),
      },
    })
  }

  async applyPatchToLiveState(input: { projectId: string; patchId: string }) {
    const patch = await prisma.sceneStatePatch.findUnique({ where: { id: input.patchId } })
    if (!patch) return
    const cache = await liveStateCacheService.get(input.projectId) || await liveStateCacheService.init(input.projectId) as any
    const current = cache?.cacheData || {}
    const patches = Array.isArray((current as any).scenePatches) ? (current as any).scenePatches : []
    await liveStateCacheService.updateCacheData(input.projectId, {
      scenePatches: patches.concat([{ id: patch.id, chapterNo: patch.chapterNo, sceneNo: patch.sceneNo }]).slice(-30),
    })
    await prisma.sceneStatePatch.update({ where: { id: input.patchId }, data: { appliedToLiveState: true, appliedAt: new Date() } })
  }
}

export class ChapterComposer {
  async composeChapter(input: { projectId: string; chapterNo: number; loopRunId?: string }) {
    const drafts = await prisma.sceneDraft.findMany({ where: { projectId: input.projectId, chapterNo: input.chapterNo }, orderBy: { sceneNo: 'asc' } })
    if (drafts.length === 0) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No scene drafts to compose', 400)
    const prompt = promptService.render('scene_compose', {
      compositionContext: JSON.stringify({ chapterNo: input.chapterNo, drafts: drafts.map(d => ({ sceneNo: d.sceneNo, content: d.content })) }, null, 2),
    })
    const fallbackContent = drafts.map(d => d.content).join('\n\n')
    const fallback = { title: `第${input.chapterNo}章`, composedContent: fallbackContent, transitionNotes: [], polishNotes: [], wordCount: wordCount(fallbackContent) }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_compose', prompt, fallback })
    const composedContent = data.composedContent || fallbackContent
    const composition = await prisma.chapterComposition.create({
      data: {
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        loopRunId: input.loopRunId,
        sceneDraftIds: json(drafts.map(d => d.id)) || '[]',
        composedContent,
        transitionNotes: json(data.transitionNotes),
        polishNotes: json(data.polishNotes),
        wordCount: Number(data.wordCount || wordCount(composedContent)),
        rawResponse,
      },
    })

    let chapter = await chapterRepository.findByProjectAndNo(input.projectId, input.chapterNo)
    if (chapter) {
      chapter = await chapterRepository.update(input.projectId, input.chapterNo, {
        title: data.title || chapter.title,
        content: composedContent,
        wordCount: composition.wordCount,
        rawResponse,
        status: 'CHAPTER_GENERATED',
      })
    } else {
      chapter = await chapterRepository.create({
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        title: data.title || `第${input.chapterNo}章`,
        content: composedContent,
        wordCount: composition.wordCount,
        rawResponse,
        status: 'CHAPTER_GENERATED',
      })
    }
    await prisma.chapterComposition.update({ where: { id: composition.id }, data: { chapterId: chapter.id } })
    await prisma.sceneDraft.updateMany({ where: { projectId: input.projectId, chapterNo: input.chapterNo }, data: { chapterId: chapter.id } })
    await prisma.scenePlan.updateMany({ where: { projectId: input.projectId, chapterNo: input.chapterNo }, data: { status: 'COMPOSED' } })
    await chapterVersionService.createVersion({
      projectId: input.projectId,
      chapterId: chapter.id,
      chapterNo: input.chapterNo,
      versionType: 'GENERATED',
      title: chapter.title,
      content: chapter.content,
      changeReason: 'Chapter composed from V3.0 scenes',
    })
    await projectRepository.updateStatus(input.projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED')
    await projectRepository.update(input.projectId, { lastGeneratedChapterNo: input.chapterNo })
    return prisma.chapterComposition.findUnique({ where: { id: composition.id } })
  }
}

export class ReactiveGenerationLoop {
  async generateChapterByScenes(input: { projectId: string; chapterNo: number; options?: { forceReplan?: boolean; maxRepairRounds?: number; autoCompose?: boolean } }) {
    const run = await prisma.sceneLoopRun.create({ data: { projectId: input.projectId, chapterNo: input.chapterNo } })
    try {
      const plans = await scenePlanner.planChapter({ projectId: input.projectId, chapterNo: input.chapterNo, forceRegenerate: input.options?.forceReplan })
      await prisma.sceneLoopRun.update({ where: { id: run.id }, data: { totalScenes: plans.length } })
      let repairedScenes = 0
      let failedScenes = 0
      for (const plan of plans) {
        try {
          let draft = await sceneWriter.writeScene({ projectId: input.projectId, chapterNo: input.chapterNo, scenePlanId: plan.id })
          let validation = await sceneValidator.validateScene({ projectId: input.projectId, chapterNo: input.chapterNo, sceneDraftId: draft.id })
          if (validation.needsRepair && (input.options?.maxRepairRounds ?? 2) > 0) {
            draft = await sceneRepairEngine.repairScene({ projectId: input.projectId, chapterNo: input.chapterNo, sceneDraftId: draft.id, validationId: validation.id, maxRounds: input.options?.maxRepairRounds })
            repairedScenes++
            validation = await sceneValidator.validateScene({ projectId: input.projectId, chapterNo: input.chapterNo, sceneDraftId: draft.id })
          }
          const patch = await sceneStateUpdater.extractPatch({ projectId: input.projectId, chapterNo: input.chapterNo, sceneDraftId: draft.id })
          await sceneStateUpdater.applyPatchToLiveState({ projectId: input.projectId, patchId: patch.id })
          await prisma.sceneLoopRun.update({ where: { id: run.id }, data: { completedScenes: { increment: 1 }, repairedScenes, failedScenes } })
        } catch (e) {
          failedScenes++
          await prisma.scenePlan.update({ where: { id: plan.id }, data: { status: 'FAILED' } })
          logger.warn('Scene generation failed: ' + String(e))
        }
      }
      const composition = input.options?.autoCompose === false ? null : await chapterComposer.composeChapter({ projectId: input.projectId, chapterNo: input.chapterNo, loopRunId: run.id })
      await prisma.sceneLoopRun.update({ where: { id: run.id }, data: { status: failedScenes ? 'FAILED' : 'COMPLETED', repairedScenes, failedScenes, finishedAt: new Date() } })
      const chapter = await chapterRepository.findByProjectAndNo(input.projectId, input.chapterNo)
      return {
        loopRunId: run.id,
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        sceneCount: plans.length,
        repairedSceneCount: repairedScenes,
        failedSceneCount: failedScenes,
        compositionId: composition?.id,
        chapterId: chapter?.id,
        status: failedScenes ? 'FAILED' : 'COMPLETED',
      }
    } catch (e) {
      await prisma.sceneLoopRun.update({ where: { id: run.id }, data: { status: 'FAILED', errorMessage: String(e), finishedAt: new Date() } })
      throw e
    }
  }
}

export class SceneDebugService {
  getPlans(projectId: string, chapterNo: number) {
    return prisma.scenePlan.findMany({ where: { projectId, chapterNo }, orderBy: { sceneNo: 'asc' } })
  }

  getDrafts(projectId: string, chapterNo: number) {
    return prisma.sceneDraft.findMany({ where: { projectId, chapterNo }, orderBy: { sceneNo: 'asc' } })
  }

  async getScene(projectId: string, chapterNo: number, sceneNo: number) {
    const plan = await prisma.scenePlan.findUnique({ where: { projectId_chapterNo_sceneNo: { projectId, chapterNo, sceneNo } } })
    const draft = await prisma.sceneDraft.findFirst({ where: { projectId, chapterNo, sceneNo }, orderBy: { createdAt: 'desc' } })
    const validations = draft ? await prisma.sceneValidation.findMany({ where: { sceneDraftId: draft.id }, orderBy: { createdAt: 'desc' } }) : []
    const repairs = draft ? await prisma.sceneRepair.findMany({ where: { sceneDraftId: draft.id }, orderBy: { createdAt: 'desc' } }) : []
    const patches = draft ? await prisma.sceneStatePatch.findMany({ where: { sceneDraftId: draft.id }, orderBy: { createdAt: 'desc' } }) : []
    return { plan, draft, validations, repairs, patches }
  }

  getLoopRuns(projectId: string, chapterNo: number) {
    return prisma.sceneLoopRun.findMany({ where: { projectId, chapterNo }, orderBy: { startedAt: 'desc' } })
  }

  getLoopRun(loopRunId: string) {
    return prisma.sceneLoopRun.findUnique({ where: { id: loopRunId } })
  }

  getComposition(projectId: string, chapterNo: number) {
    return prisma.chapterComposition.findFirst({ where: { projectId, chapterNo }, orderBy: { createdAt: 'desc' } })
  }
}

export const scenePlanner = new ScenePlanner()
export const sceneContextBuilder = new SceneContextBuilder()
export const sceneWriter = new SceneWriter()
export const sceneValidator = new SceneValidator()
export const sceneRepairEngine = new SceneRepairEngine()
export const sceneStateUpdater = new SceneStateUpdater()
export const chapterComposer = new ChapterComposer()
export const reactiveGenerationLoop = new ReactiveGenerationLoop()
export const sceneDebugService = new SceneDebugService()
