import { scenePlanRepository } from '../../repositories/ScenePlanRepository'
import { sceneDraftRepository } from '../../repositories/SceneDraftRepository'
import { sceneValidationRepository } from '../../repositories/SceneValidationRepository'
import { sceneRepairRepository } from '../../repositories/SceneRepairRepository'
import { sceneStatePatchRepository } from '../../repositories/SceneStatePatchRepository'
import { sceneLoopRunRepository } from '../../repositories/SceneLoopRunRepository'
import { chapterCompositionRepository } from '../../repositories/ChapterCompositionRepository'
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

const SCENE_PLAN_MIN = 3
const SCENE_PLAN_MAX = 7
const VALIDATION_REPAIR_THRESHOLD = 75
const MAX_PATCHES_IN_CACHE = 30
const PRIOR_DRAFT_EXCERPT_CHARS = 240
const TOTAL_SCENE_LOOP_TIMEOUT_MS = 600_000
const SCENE_GENERATE_RETRY_COUNT = 2
const SCENE_GENERATE_RETRY_DELAYS = [2_000, 5_000]
const FALLBACK_SCENE_PLANS = [
  { sceneNo: 1, sceneTitle: '开场压力', sceneType: 'SETUP', sceneGoal: '建立目标和压力', tensionTarget: 60, coolPointTarget: 50 },
  { sceneNo: 2, sceneTitle: '核心冲突', sceneType: 'CONFLICT', sceneGoal: '推进正面对抗', tensionTarget: 78, coolPointTarget: 70 },
  { sceneNo: 3, sceneTitle: '爽点钩子', sceneType: 'COOL_POINT', sceneGoal: '完成反击并留下钩子', tensionTarget: 86, coolPointTarget: 90 },
]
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
  let lastError: Error | undefined
  for (let attempt = 0; attempt <= SCENE_GENERATE_RETRY_COUNT; attempt++) {
    try {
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
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))
      const isTimeout = lastError.message.toLowerCase().includes('timeout') || lastError.message.toLowerCase().includes('timed out') || lastError.message.toLowerCase().includes('aborted')
      if (isTimeout && attempt < SCENE_GENERATE_RETRY_COUNT) {
        const delay = SCENE_GENERATE_RETRY_DELAYS[attempt] || 5_000
        logger.warn(`Scene generateJson timeout retry ${attempt + 1}/${SCENE_GENERATE_RETRY_COUNT}, delaying ${delay}ms: ${lastError.message}`)
        await new Promise(resolve => setTimeout(resolve, delay))
        continue
      }
      break
    }
  }

  logger.error(`Scene generateJson failed after ${SCENE_GENERATE_RETRY_COUNT} retries, using fallback: ${lastError?.message}`)
  await aiLogRepository.create({
    projectId: input.projectId,
    stage: input.stage,
    prompt: input.prompt,
    rawResponse: '',
    parsedResult: JSON.stringify(input.fallback),
    success: false,
    errorMessage: `All retries failed: ${lastError?.message}; fallback used`,
    modelName: 'unknown',
    provider: 'unknown',
    durationMs: 0,
  })
  return { data: input.fallback, rawResponse: '' }
}

export class ScenePlanner {
  async planChapter(input: { projectId: string; chapterNo: number; forceRegenerate?: boolean }) {
    const existing = await scenePlanRepository.findManyByProjectAndChapter(input.projectId, input.chapterNo)
    if (existing.length > 0 && !input.forceRegenerate) return existing

    if (input.forceRegenerate) {
      await scenePlanRepository.deleteManyByProjectAndChapter(input.projectId, input.chapterNo)
    }

    const ctx = await contextBuilder.buildChapterContextV25({ projectId: input.projectId, chapterNo: input.chapterNo })
    const outline = await outlineRepository.findByChapterNo(input.projectId, input.chapterNo)
    const prompt = promptService.render('scene_plan', {
      chapterContext: JSON.stringify({ ...ctx, currentOutline: outline }, null, 2),
    })
    const fallback = {
      scenes: FALLBACK_SCENE_PLANS,
    }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_plan', prompt, fallback })
    const scenes = Array.isArray(data.scenes) ? data.scenes.slice(0, SCENE_PLAN_MAX) : fallback.scenes
    const normalized = scenes.length >= SCENE_PLAN_MIN ? scenes : fallback.scenes

    const created = []
    for (const scene of normalized) {
      const sceneNo: number = Number(scene.sceneNo || created.length + 1)
      created.push(await scenePlanRepository.create({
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
          wordCountTarget: Number(scene.wordCountTarget || 800),
          hookRequirement: scene.hookRequirement,
          requiredEvents: json(scene.requiredEvents),
          requiredStateChanges: json(scene.requiredStateChanges),
          relatedTemplates: json(scene.relatedTemplates),
          relatedForeshadowing: json(scene.relatedForeshadowing),
          rawResponse,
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
      scenePlanRepository.findByCompoundKey(input.projectId, input.chapterNo, input.sceneNo),
      sceneDraftRepository.findManyByProjectAndChapter(input.projectId, input.chapterNo, { beforeSceneNo: input.sceneNo }),
      sceneStatePatchRepository.findManyByProjectAndChapter(input.projectId, input.chapterNo),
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
      previousSceneSummaries: priorDrafts.map(draft => ({ sceneNo: draft.sceneNo, excerpt: [...draft.content].slice(0, PRIOR_DRAFT_EXCERPT_CHARS).join('') })),
      priorStatePatches: priorPatches,
    }
  }
}

export class SceneWriter {
  async writeScene(input: { projectId: string; chapterNo: number; scenePlanId: string }) {
    const plan = await scenePlanRepository.findById(input.scenePlanId)
    if (!plan) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene plan not found', 404)
    await scenePlanRepository.update(plan.id, { status: 'GENERATING' })
    const ctx = await sceneContextBuilder.buildSceneContext({ projectId: input.projectId, chapterNo: input.chapterNo, sceneNo: plan.sceneNo })
    const prompt = promptService.render('scene_write', { sceneContext: JSON.stringify(ctx, null, 2), wordCountTarget: plan.wordCountTarget || 800 })
    const fallback = { content: `${plan.sceneTitle}\n\n本场景围绕${plan.sceneGoal}展开，冲突逐步升级，并在结尾留下新的期待。`, usedTemplates: [], usedRules: [], wordCount: 120 }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_write', prompt, fallback })
    const content = data.content || fallback.content
    const draft = await sceneDraftRepository.create({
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
      })
    await scenePlanRepository.update(plan.id, { status: 'GENERATED' })
    return draft
  }
}

export class SceneValidator {
  async validateScene(input: { projectId: string; chapterNo: number; sceneDraftId: string }) {
    const draft = await sceneDraftRepository.findById(input.sceneDraftId, { scenePlan: true })
    if (!draft) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene draft not found', 404)
    await scenePlanRepository.update(draft.scenePlanId, { status: 'VALIDATING' })
    const ctx = await sceneContextBuilder.buildSceneContext({ projectId: input.projectId, chapterNo: input.chapterNo, sceneNo: draft.sceneNo })
    const prompt = promptService.render('scene_validate', { sceneContext: JSON.stringify({ ...ctx, draftContent: draft.content }, null, 2) })
    const fallback = { overallScore: 80, goalAchieved: true, consistencyScore: 80, characterScore: 80, conflictScore: 80, rhythmScore: 80, tensionScore: 80, hookScore: 80, problems: [], suggestions: [], needsRepair: false, repairInstructions: '' }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_validate', prompt, fallback })
    const overallScore = Number(data.overallScore || 0)
    const needsRepair = Boolean(data.needsRepair) || overallScore < VALIDATION_REPAIR_THRESHOLD || data.goalAchieved === false
    const validation = await sceneValidationRepository.create({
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
      })
    await scenePlanRepository.update(draft.scenePlanId, { status: needsRepair ? 'NEEDS_REPAIR' : 'VALIDATED' })
    return validation
  }
}

export class SceneRepairEngine {
  async repairScene(input: { projectId: string; chapterNo: number; sceneDraftId: string; validationId: string }) {
    const [draft, validation] = await Promise.all([
      sceneDraftRepository.findById(input.sceneDraftId, { scenePlan: true }),
      sceneValidationRepository.findById(input.validationId),
    ])
    if (!draft || !validation) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene draft or validation not found', 404)
    const plan = (draft as any).scenePlan || await scenePlanRepository.findById(draft.scenePlanId)
    await scenePlanRepository.update(draft.scenePlanId, { status: 'REPAIRING' })
    const repairRound = await sceneRepairRepository.countByDraftId(draft.id) + 1
    const prompt = promptService.render('scene_repair', {
      repairContext: JSON.stringify({ plan, beforeContent: draft.content, validation }, null, 2),
    })
    const fallback = { afterContent: draft.content, repairResult: { fixedProblems: [], notes: 'No repair fallback.' } }
    const { data } = await generateJson({ projectId: input.projectId, stage: 'scene_repair', prompt, fallback })
    const afterContent = data.afterContent || draft.content
    const updated = await prisma.$transaction(async (tx) => {
      await sceneRepairRepository.create({
          projectId: input.projectId,
          chapterNo: input.chapterNo,
          scenePlanId: draft.scenePlanId,
          sceneDraftId: draft.id,
          repairRound,
          beforeContent: draft.content,
          afterContent,
          repairReason: validation.repairInstructions || 'Scene validation requested repair',
          repairResult: json(data.repairResult),
        }, tx)
      const draftUpdated = await sceneDraftRepository.update(draft.id, {
        content: afterContent, wordCount: wordCount(afterContent), status: 'REPAIRED',
      }, tx)
      await scenePlanRepository.update(draft.scenePlanId, { status: 'REPAIRED' }, tx)
      return draftUpdated
    })
    return updated
  }
}

export class SceneStateUpdater {
  async extractPatch(input: { projectId: string; chapterNo: number; sceneDraftId: string }) {
    const draft = await sceneDraftRepository.findById(input.sceneDraftId, { scenePlan: true })
    if (!draft) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Scene draft not found', 404)
    const plan = (draft as any).scenePlan || await scenePlanRepository.findById(draft.scenePlanId)
    const prompt = promptService.render('scene_state_patch', { sceneContext: JSON.stringify({ plan, content: draft.content }, null, 2) })
    const fallback = { characterChanges: [], locationChanges: [], conflictChanges: [], foreshadowingChanges: [], itemChanges: [], powerChanges: [], relationshipChanges: [], eventCandidates: [] }
    const { data } = await generateJson({ projectId: input.projectId, stage: 'scene_state_patch', prompt, fallback })
    return sceneStatePatchRepository.create({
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
      })
  }

  async applyPatchToLiveState(input: { projectId: string; patchId: string }) {
    const patch = await sceneStatePatchRepository.findById(input.patchId)
    if (!patch) return
    const cache = await liveStateCacheService.get(input.projectId) || await liveStateCacheService.init(input.projectId) as any
    const current = cache?.cacheData || {}
    const patches = Array.isArray((current as any).scenePatches) ? (current as any).scenePatches : []
    await liveStateCacheService.updateCacheData(input.projectId, {
      scenePatches: patches.concat([{ id: patch.id, chapterNo: patch.chapterNo, sceneNo: patch.sceneNo }]).slice(-MAX_PATCHES_IN_CACHE),
    })
    await sceneStatePatchRepository.updateApplied(input.patchId, true, new Date())
  }
}

export class ChapterComposer {
  async composeChapter(input: { projectId: string; chapterNo: number; loopRunId?: string; forceRecompose?: boolean }) {
    // Idempotency guard: return existing composition unless forceRecompose
    if (!input.forceRecompose) {
      const existing = await chapterCompositionRepository.findFirstByProjectAndChapter(input.projectId, input.chapterNo)
      if (existing) return existing
    }

    const drafts = await sceneDraftRepository.findManyByProjectAndChapter(input.projectId, input.chapterNo)
    // Filter failed scenes from composition
    const validDrafts = drafts.filter(d => d.status !== 'FAILED')
    if (validDrafts.length === 0) throw new AppError(ErrorCode.VALIDATION_ERROR, 'No valid scene drafts to compose (all failed)', 400)
    const prompt = promptService.render('scene_compose', {
      compositionContext: JSON.stringify({ chapterNo: input.chapterNo, drafts: validDrafts.map(d => ({ sceneNo: d.sceneNo, content: d.content })) }, null, 2),
    })
    const fallbackContent = validDrafts.map(d => d.content).join('\n\n')
    const fallback = { title: `第${input.chapterNo}章`, composedContent: fallbackContent, transitionNotes: [], polishNotes: [], wordCount: wordCount(fallbackContent) }
    const { data, rawResponse } = await generateJson({ projectId: input.projectId, stage: 'scene_compose', prompt, fallback })
    const composedContent = data.composedContent || fallbackContent
    const composition = await chapterCompositionRepository.create({
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        loopRunId: input.loopRunId,
        sceneDraftIds: json(validDrafts.map(d => d.id)) || '[]',
        composedContent,
        transitionNotes: json(data.transitionNotes),
        polishNotes: json(data.polishNotes),
        wordCount: Number(data.wordCount || wordCount(composedContent)),
        rawResponse,
      })

    // Atomically update chapter, link composition/drafts/plans, update project status, create version
    const result = await prisma.$transaction(async (tx) => {
      let chapter = await chapterRepository.findByProjectAndNo(input.projectId, input.chapterNo, tx)
      if (chapter) {
        chapter = await chapterRepository.update(input.projectId, input.chapterNo, {
          title: data.title || chapter.title,
          content: composedContent,
          wordCount: composition.wordCount,
          rawResponse,
          status: 'CHAPTER_GENERATED',
        }, tx)
      } else {
        chapter = await chapterRepository.create({
          projectId: input.projectId,
          chapterNo: input.chapterNo,
          title: data.title || `第${input.chapterNo}章`,
          content: composedContent,
          wordCount: composition.wordCount,
          rawResponse,
          status: 'CHAPTER_GENERATED',
        }, tx)
      }
      await chapterCompositionRepository.update(composition.id, { chapterId: chapter.id }, tx)
      await sceneDraftRepository.updateManyByProjectAndChapter(input.projectId, input.chapterNo, { chapterId: chapter.id }, tx)
      await scenePlanRepository.updateManyByProjectAndChapter(input.projectId, input.chapterNo, { status: 'COMPOSED' }, tx)
      await projectRepository.updateStatus(input.projectId, 'CHAPTER_GENERATED', 'CHAPTER_GENERATED', tx)
      await projectRepository.update(input.projectId, { lastGeneratedChapterNo: input.chapterNo }, tx)
      await chapterVersionService.createVersion({
        projectId: input.projectId,
        chapterId: chapter.id,
        chapterNo: input.chapterNo,
        versionType: 'GENERATED',
        title: chapter.title,
        content: chapter.content,
        changeReason: 'Chapter composed from V3.0 scenes',
      }, tx)
      return chapter
    })

    return chapterCompositionRepository.findById(composition.id)
  }
}

export class ReactiveGenerationLoop {
  async generateChapterByScenes(input: { projectId: string; chapterNo: number; options?: { forceReplan?: boolean; maxRepairRounds?: number; autoCompose?: boolean } }) {
    const run = await sceneLoopRunRepository.create({ projectId: input.projectId, chapterNo: input.chapterNo } as any)
    const startTime = Date.now()
    try {
      const plans = await scenePlanner.planChapter({ projectId: input.projectId, chapterNo: input.chapterNo, forceRegenerate: input.options?.forceReplan })
      await sceneLoopRunRepository.update(run.id, { totalScenes: plans.length })

      // Phase 1: Parallel write all scenes
      const draftResults = await Promise.all(
        plans.map(async (plan) => {
          try {
            const draft = await sceneWriter.writeScene({ projectId: input.projectId, chapterNo: input.chapterNo, scenePlanId: plan.id })
            return { plan, draft, success: true, error: null }
          } catch (e) {
            await scenePlanRepository.update(plan.id, { status: 'FAILED' })
            logger.warn(`Scene write failed for plan ${plan.id}: ` + String(e))
            return { plan, draft: null, success: false, error: e }
          }
        }),
      )

      // Phase 2: Parallel validate all successful drafts
      const validationResults = await Promise.all(
        draftResults.map(async (result) => {
          if (!result.success || !result.draft) return result
          try {
            const validation = await sceneValidator.validateScene({
              projectId: input.projectId,
              chapterNo: input.chapterNo,
              sceneDraftId: result.draft.id,
            })
            return { ...result, validation, success: true }
          } catch (e) {
            logger.warn(`Scene validation failed for draft ${result.draft.id}: ` + String(e))
            return { ...result, validation: null, success: false, error: e }
          }
        }),
      )

      // Phase 3: Parallel repair for failed validations (maxRepairRounds per scene)
      const maxRepairRounds = input.options?.maxRepairRounds ?? 2
      const repairedResults = await Promise.all(
        validationResults.map(async (result) => {
          if (!result.success || !(result as any).validation) return result
          let validation = (result as any).validation
          let draft = result.draft!
          let repairRound = 0
          try {
            while (validation.needsRepair && repairRound < maxRepairRounds) {
              draft = await sceneRepairEngine.repairScene({
                projectId: input.projectId,
                chapterNo: input.chapterNo,
                sceneDraftId: draft.id,
                validationId: validation.id,
              })
              repairRound++
              validation = await sceneValidator.validateScene({
                projectId: input.projectId,
                chapterNo: input.chapterNo,
                sceneDraftId: draft.id,
              })
            }
            return { ...result, draft, validation, repairRound, success: true }
          } catch (e) {
            logger.warn(`Scene repair failed for draft ${draft.id}: ` + String(e))
            return { ...result, draft, validation, repairRound, success: false, error: e }
          }
        }),
      )

      // Count failures and update loop run
      const failedResults = repairedResults.filter((r) => !r.success)
      const successfulResults = repairedResults.filter((r) => r.success)
      const repairedCount = successfulResults.filter((r) => (r as any).repairRound > 0).length

      await sceneLoopRunRepository.update(run.id, {
        completedScenes: successfulResults.length,
        repairedScenes: repairedCount,
        failedScenes: failedResults.length,
      })

      // Phase 4: Parallel extract patches for successful scenes
      await Promise.all(
        successfulResults.map(async (result) => {
          if (!result.draft) return
          try {
            const patch = await sceneStateUpdater.extractPatch({
              projectId: input.projectId,
              chapterNo: input.chapterNo,
              sceneDraftId: result.draft.id,
            })
            await sceneStateUpdater.applyPatchToLiveState({ projectId: input.projectId, patchId: patch.id })
          } catch (e) {
            logger.warn(`Scene state patch failed for draft ${result.draft.id}: ` + String(e))
          }
        }),
      )

      // Mark failed scenes
      for (const result of failedResults) {
        if (result.plan) {
          await scenePlanRepository.update(result.plan.id, { status: 'FAILED' })
        }
      }

      // Check total time budget
      const elapsed = Date.now() - startTime
      if (elapsed > TOTAL_SCENE_LOOP_TIMEOUT_MS) {
        logger.warn(`Scene loop exceeded time budget: ${elapsed}ms > ${TOTAL_SCENE_LOOP_TIMEOUT_MS}ms`)
      }

      // Check failure rate
      const failureRate = plans.length > 0 ? failedResults.length / plans.length : 0
      const hasFailures = failedResults.length > 0
      const overallFailed = failureRate > 0.5

      // Compose chapter if autoCompose is enabled
      let composition: any = null
      if (input.options?.autoCompose !== false) {
        composition = await chapterComposer.composeChapter({ projectId: input.projectId, chapterNo: input.chapterNo, loopRunId: run.id })
      }

      const chapter = await chapterRepository.findByProjectAndNo(input.projectId, input.chapterNo)
      await sceneLoopRunRepository.update(run.id, {
        status: overallFailed ? 'FAILED' : hasFailures ? 'COMPLETED_WITH_FAILURES' : 'COMPLETED',
        finishedAt: new Date(),
      })

      return {
        loopRunId: run.id,
        projectId: input.projectId,
        chapterNo: input.chapterNo,
        sceneCount: plans.length,
        repairedSceneCount: repairedCount,
        failedSceneCount: failedResults.length,
        compositionId: composition?.id,
        chapterId: chapter?.id,
        status: overallFailed ? 'FAILED' : hasFailures ? 'COMPLETED_WITH_FAILURES' : 'COMPLETED',
      }
    } catch (e) {
      await sceneLoopRunRepository.update(run.id, { status: 'FAILED', errorMessage: String(e), finishedAt: new Date() })
      throw e
    }
  }
}

export class SceneDebugService {
  getPlans(projectId: string, chapterNo: number) {
    return scenePlanRepository.findManyByProjectAndChapter(projectId, chapterNo)
  }

  getDrafts(projectId: string, chapterNo: number) {
    return sceneDraftRepository.findManyByProjectAndChapter(projectId, chapterNo)
  }

  async getScene(projectId: string, chapterNo: number, sceneNo: number) {
    const plan = await scenePlanRepository.findByCompoundKey(projectId, chapterNo, sceneNo)
    const draft = await sceneDraftRepository.findByCompoundKey(projectId, chapterNo, sceneNo)
    const validations = draft ? await sceneValidationRepository.findManyByDraftId(draft.id) : []
    const repairs = draft ? await sceneRepairRepository.findManyByDraftId(draft.id) : []
    const patches = draft ? await sceneStatePatchRepository.findManyByDraftId(draft.id) : []
    return { plan, draft, validations, repairs, patches }
  }

  getLoopRuns(projectId: string, chapterNo: number) {
    return sceneLoopRunRepository.findManyByProjectAndChapter(projectId, chapterNo)
  }

  getLoopRun(loopRunId: string) {
    return sceneLoopRunRepository.findById(loopRunId)
  }

  getComposition(projectId: string, chapterNo: number) {
    return chapterCompositionRepository.findFirstByProjectAndChapter(projectId, chapterNo)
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
