import {
  DashboardDto,
  DashboardRiskDto,
  GenerationModeRecommendation,
  LongformProgress,
  NextBestAction,
  ProjectDto,
  STATUS_ACTION_LABELS,
} from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'
import { llmConfigStore } from './LLMConfigStore'
import { workflowRecoveryService } from './WorkflowRecoveryService'
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { reviewRepository } from '../repositories/ReviewRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { snapshotRepository } from '../repositories/SnapshotRepository'
import { chapterVersionRepository } from '../repositories/ChapterVersionRepository'
import { liveStateCacheRepository } from '../repositories/LiveStateCacheRepository'
import { temporalStateRepository } from '../repositories/TemporalStateRepository'
import { eventLogRepository } from '../repositories/EventLogRepository'
import { experienceEvaluationRepository } from '../repositories/ExperienceEvaluationRepository'
import { tensionCurvePointRepository } from '../repositories/TensionCurvePointRepository'
import { scenePlanRepository } from '../repositories/ScenePlanRepository'
import { sceneDraftRepository } from '../repositories/SceneDraftRepository'
import { sceneLoopRunRepository } from '../repositories/SceneLoopRunRepository'
import { chapterCompositionRepository } from '../repositories/ChapterCompositionRepository'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'

const TARGET_CHAPTER_COUNT = 500
const OUTLINE_STAGE_SIZE = 30

function statusLabel(status?: string) {
  return status ? STATUS_ACTION_LABELS[status] || status : '未生成'
}

function parseJsonField(value: any, fallback: any) {
  if (!value) return fallback
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function normalizeScore(value: any) {
  if (value === undefined || value === null) return undefined
  const num = Number(value)
  if (!Number.isFinite(num)) return undefined
  const normalized = num > 0 && num <= 10 ? num * 10 : num
  return Math.max(0, Math.min(100, Math.round(normalized)))
}

function toProjectDto(project: any): ProjectDto {
  return {
    id: project.id,
    title: project.title ?? undefined,
    genre: project.genre,
    style: project.style,
    lengthType: project.lengthType,
    userSeedPrompt: project.userSeedPrompt ?? undefined,
    status: project.status,
    currentStage: project.currentStage,
    selectedConceptId: project.selectedConceptId ?? undefined,
    lastGeneratedChapterNo: project.lastGeneratedChapterNo ?? undefined,
    lastAcceptedChapterNo: project.lastAcceptedChapterNo ?? undefined,
    workflowMode: project.workflowMode,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  }
}

function longformPhase(chapterNo: number) {
  if (chapterNo <= 10) return '开局'
  if (chapterNo <= 50) return '初期成长'
  if (chapterNo <= 100) return '世界扩大'
  if (chapterNo <= 200) return '中段推进'
  if (chapterNo <= 300) return '中后段'
  if (chapterNo <= 450) return '后期升级'
  return '完结收束'
}

function nextMultiple(afterChapter: number, step: number) {
  const base = Math.max(0, afterChapter)
  return Math.min(TARGET_CHAPTER_COUNT, Math.max(step, Math.ceil((base + 1) / step) * step))
}

function buildLongformProgress(acceptedChapterNo: number, generatedChapterNo: number): LongformProgress {
  const currentChapterNo = Math.max(1, generatedChapterNo || acceptedChapterNo + 1 || 1)
  return {
    targetChapterCount: TARGET_CHAPTER_COUNT,
    acceptedChapterNo,
    generatedChapterNo,
    currentChapterNo,
    completionPercent: Math.min(100, Math.round((acceptedChapterNo / TARGET_CHAPTER_COUNT) * 1000) / 10),
    currentPhase: longformPhase(Math.max(1, acceptedChapterNo + 1)),
    nextSnapshotChapter: nextMultiple(acceptedChapterNo, 5),
    nextCreativeReviewChapter: nextMultiple(acceptedChapterNo, 25),
    nextKnowledgeReviewChapter: nextMultiple(acceptedChapterNo, 50),
    nextMainlineReviewChapter: nextMultiple(acceptedChapterNo, 100),
  }
}

function action(
  type: string,
  label: string,
  description: string,
  enabled = true,
  route?: string,
  payload?: Record<string, unknown>,
): NextBestAction {
  return { type, label, description, enabled, route, payload }
}

function getNextAction(input: {
  project: any
  modelReady: boolean
  hasConcepts: boolean
  hasSelectedConcept: boolean
  hasSetting: boolean
  hasCharacters: boolean
  hasOutline: boolean
  currentChapterNo: number
  targetChapterNo: number
  hasTargetOutline: boolean
  recoverableFailure?: { inferredStatus: string; reason: string; chapterNo?: number }
  latestChapterStatus?: string
}): NextBestAction {
  const { project } = input
  if (!input.modelReady) {
    return action('CONFIGURE_MODEL', '配置并测试模型', '先确认大模型连接可用，再开始真实生成。', true, '/settings')
  }
  if (project.status === 'FAILED' && input.recoverableFailure) {
    return action(
      'RECOVER_WORKFLOW_STATE',
      '恢复流程状态',
      input.recoverableFailure.reason || '已有章节状态可继续推进，恢复后可继续自检、润色或接受。',
      true,
      undefined,
      { inferredStatus: input.recoverableFailure.inferredStatus, chapterNo: input.recoverableFailure.chapterNo },
    )
  }
  if (!input.hasConcepts || project.status === 'INIT' || project.status === 'FAILED') {
    return action('GENERATE_CONCEPTS', '生成创意方案', '根据题材、风格、篇幅和种子想法生成候选创意。')
  }
  if (!input.hasSelectedConcept || project.status === 'CONCEPT_GENERATED') {
    return action('SELECT_CONCEPT', '选择创意方案', '先确定主卖点、主角方向和主线冲突，再生成世界观。')
  }
  if (!input.hasSetting || project.status === 'CONCEPT_SELECTED') {
    return action('GENERATE_SETTING', '生成世界观', '补齐世界规则、力量体系、阵营关系和冲突来源。')
  }
  if (!input.hasCharacters || project.status === 'SETTING_GENERATED') {
    return action('GENERATE_CHARACTERS', '生成人物卡', '生成主角、关键配角、反派和成长线。')
  }
  if (!input.hasOutline || project.status === 'CHARACTER_GENERATED') {
    return action('GENERATE_OUTLINE', '生成前 30 章大纲', '先生成第一批章节路线，后续每 30 章继续扩展。')
  }
  if (project.status === 'OUTLINE_GENERATED') {
    if (!input.hasTargetOutline) {
      return action('EXTEND_OUTLINE', '扩展后续大纲', '下一章还没有大纲，请先生成下一批章节路线。', true, undefined, {
        startChapterNo: input.targetChapterNo,
        count: OUTLINE_STAGE_SIZE,
      })
    }
    return action('GENERATE_CHAPTER', '生成当前章节', '建议先检查本章大纲的冲突、伏笔和钩子，再选择普通或场景级生成。', true, undefined, {
      chapterNo: input.targetChapterNo,
    })
  }
  if (project.status === 'CHAPTER_GENERATED') {
    return action('REVIEW_CHAPTER', '自检当前章节', '检查人物、世界观、节奏、冲突、卖点、伏笔和结尾钩子。', true, undefined, {
      chapterNo: input.currentChapterNo,
    })
  }
  if (project.status === 'CHAPTER_REVIEWED') {
    return action('POLISH_CHAPTER', '润色当前章节', '根据自检问题生成优化版正文。', true, undefined, { chapterNo: input.currentChapterNo })
  }
  if (project.status === 'CHAPTER_POLISHED') {
    return action('ACCEPT_CHAPTER', '接受并写入记忆', '接受后写入摘要、事件、人物状态、伏笔、时间态和版本。', true, undefined, {
      chapterNo: input.currentChapterNo,
    })
  }
  if (project.status === 'CHAPTER_POST_PROCESSING_FAILED') {
    return action('RETRY_POST_PROCESS', '重试记忆写入', '正文已完成，但长期记忆写入失败，需要先重试。', true, undefined, {
      chapterNo: input.currentChapterNo,
    })
  }
  if (project.status === 'READY_FOR_NEXT_CHAPTER') {
    // Check if latest chapter hasn't been reviewed/polished/accepted yet
    if (input.latestChapterStatus === 'CHAPTER_GENERATED') {
      return action('REVIEW_CHAPTER', '自检当前章节', '最新章节已生成但未自检，先完成自检、润色和接受。', true, undefined, {
        chapterNo: input.currentChapterNo,
      })
    }
    if (input.latestChapterStatus === 'CHAPTER_REVIEWED') {
      return action('POLISH_CHAPTER', '润色当前章节', '最新章节已自检但未润色，先润色再接受。', true, undefined, {
        chapterNo: input.currentChapterNo,
      })
    }
    if (input.latestChapterStatus === 'CHAPTER_POLISHED') {
      return action('ACCEPT_CHAPTER', '接受并写入记忆', '最新章节已润色但未接受，先接受再继续。', true, undefined, {
        chapterNo: input.currentChapterNo,
      })
    }
    if (!input.hasTargetOutline) {
      return action('EXTEND_OUTLINE', '扩展后续大纲', '下一章还没有大纲，请先生成下一批章节路线，再继续正文。', true, undefined, {
        startChapterNo: input.targetChapterNo,
        count: OUTLINE_STAGE_SIZE,
      })
    }
    return action('GENERATE_NEXT_CHAPTER', '生成下一章', '继续按大纲推进下一章，生成后再自检、润色和接受。')
  }
  return action('VIEW_DETAILS', '查看当前详情', '当前状态需要进入深度页面确认。', true, `/projects/${project.id}/chapters/${input.currentChapterNo}`)
}

function recommendMode(outline: any, chapterNo: number): GenerationModeRecommendation {
  const haystack = [
    outline?.chapterTitle,
    outline?.chapterGoal,
    outline?.mainEvent,
    outline?.conflict,
    outline?.hook,
  ].filter(Boolean).join(' ')
  const keywords = ['大战', '战斗', '决战', '高潮', '反转', '对峙', '秘境', '地图', '完结', '揭露', '危机', '追杀', '拍卖']
  const reasons: string[] = []
  if (chapterNo === 1) reasons.push('第一章承担开篇钩子和读者留存，建议拆成场景打磨。')
  if (chapterNo % 50 === 0) reasons.push('阶段节点适合使用场景级生成，便于控制冲突和伏笔收束。')
  if (outline?.expectedWordCount && outline.expectedWordCount >= 3000) reasons.push('预计字数较长，场景级生成更容易控制节奏。')
  const matched = keywords.filter((keyword) => haystack.includes(keyword))
  if (matched.length > 0) reasons.push('大纲包含高复杂度关键词：' + matched.slice(0, 3).join('、') + '。')
  if (reasons.length === 0) reasons.push('本章复杂度较低，普通生成更快，适合过渡章或信息推进章。')
  const recommendedMode = reasons.some((item) => !item.includes('普通生成更快')) ? 'scene' : 'normal'
  return {
    recommendedMode,
    label: recommendedMode === 'scene' ? '建议使用场景级生成' : '建议使用普通生成',
    reasons,
    chapterNo,
  }
}

function buildOutlineProgress(input: {
  outlines: any[]
  chapters: any[]
  acceptedChapterNo: number
  generatedChapterNo: number
  targetChapterNo: number
}) {
  const plannedSet = new Set(input.outlines.map((outline) => Number(outline.chapterNo)))
  const generatedSet = new Set(input.chapters.map((chapter) => Number(chapter.chapterNo)))
  const acceptedSet = new Set(
    input.chapters
      .filter((chapter) => chapter.status === 'FINAL' || Boolean(chapter.finalContent))
      .map((chapter) => Number(chapter.chapterNo)),
  )
  const maxPlanned = input.outlines.reduce((max, outline) => Math.max(max, Number(outline.chapterNo || 0)), 0)
  const maxVisible = Math.max(OUTLINE_STAGE_SIZE, maxPlanned, input.targetChapterNo)
  const stageCount = Math.ceil(maxVisible / OUTLINE_STAGE_SIZE)
  const stages = Array.from({ length: stageCount }).map((_, index) => {
    const startChapterNo = index * OUTLINE_STAGE_SIZE + 1
    const endChapterNo = Math.min((index + 1) * OUTLINE_STAGE_SIZE, TARGET_CHAPTER_COUNT)
    let plannedCount = 0
    let generatedCount = 0
    let acceptedCount = 0
    for (let chapterNo = startChapterNo; chapterNo <= endChapterNo; chapterNo += 1) {
      if (plannedSet.has(chapterNo)) plannedCount += 1
      if (generatedSet.has(chapterNo)) generatedCount += 1
      if (acceptedSet.has(chapterNo)) acceptedCount += 1
    }
    return {
      startChapterNo,
      endChapterNo,
      plannedCount,
      generatedCount,
      acceptedCount,
      missingOutlineCount: OUTLINE_STAGE_SIZE - plannedCount,
      complete: plannedCount >= OUTLINE_STAGE_SIZE,
    }
  })
  return {
    plannedChapterCount: plannedSet.size,
    generatedChapterCount: Math.max(generatedSet.size, input.generatedChapterNo),
    acceptedChapterCount: Math.max(acceptedSet.size, input.acceptedChapterNo),
    nextChapterNo: input.targetChapterNo,
    nextOutlineReady: plannedSet.has(input.targetChapterNo),
    stages,
  }
}

function normalizeConflict(item: any) {
  if (!item) return null
  return {
    title: item.title || item.name || item.eventType || '未命名冲突',
    status: item.status,
    detail: item.detail || item.description,
    chapterNo: item.chapterNo,
    source: item.source,
    eventType: item.eventType,
  }
}

function buildRisks(input: {
  projectStatus: string
  modelReady: boolean
  reviewScore?: number | null
  experienceScore?: number | null
  tensionScore?: number | null
  openForeshadowingCount: number
  acceptedChapterNo: number
  hasMemory: boolean
  nextOutlineReady: boolean
  recentMissingConflictCount: number
  recentMissingHookCount: number
  recentMissingForeshadowingCount: number
  recoverableFailureReason?: string
}): DashboardRiskDto[] {
  const risks: DashboardRiskDto[] = []
  if (!input.modelReady) {
    risks.push({
      level: 'danger',
      title: '模型未就绪',
      description: '真实生成前需要先保存并测试大模型配置。',
      actionLabel: '去设置',
    })
  }
  if (input.projectStatus === 'CHAPTER_POST_PROCESSING_FAILED') {
    risks.push({
      level: 'danger',
      title: '记忆写入失败',
      description: '请先重试后处理，否则后续章节会缺少摘要、事件和人物状态。',
      actionLabel: '重试后处理',
    })
  }
  if (input.projectStatus === 'FAILED' && input.recoverableFailureReason) {
    risks.push({
      level: 'warning',
      title: '流程状态不一致',
      description: input.recoverableFailureReason,
      actionLabel: '恢复流程状态',
    })
  }
  if (!input.nextOutlineReady) {
    risks.push({
      level: 'warning',
      title: '下一章缺少大纲',
      description: '需要先扩展后续大纲，再继续生成正文。',
      actionLabel: '扩展大纲',
    })
  }
  if (input.reviewScore !== undefined && input.reviewScore !== null && input.reviewScore < 75) {
    risks.push({
      level: 'warning',
      title: '自检分偏低',
      description: '最近章节自检分 ' + input.reviewScore + '，建议先润色或重写关键段落。',
    })
  }
  if (input.experienceScore !== undefined && input.experienceScore !== null && input.experienceScore < 75) {
    risks.push({
      level: 'warning',
      title: '经验评分偏低',
      description: '爽点、冲突或商业节奏可能不足。',
    })
  }
  if (input.tensionScore !== undefined && input.tensionScore !== null && input.tensionScore < 55) {
    risks.push({
      level: 'warning',
      title: '张力偏弱',
      description: '可以补充冲突、危机或结尾钩子。',
    })
  }
  if (input.openForeshadowingCount >= 12) {
    risks.push({
      level: 'warning',
      title: '未回收伏笔较多',
      description: '当前还有 ' + input.openForeshadowingCount + ' 个开放伏笔，建议安排回收节奏。',
    })
  }
  if (input.recentMissingConflictCount >= 3) {
    risks.push({
      level: 'warning',
      title: '近期大纲缺冲突',
      description: '最近大纲中有多章没有填写冲突，可能导致章节推进变平。',
    })
  }
  if (input.recentMissingHookCount >= 3) {
    risks.push({
      level: 'warning',
      title: '近期大纲缺钩子',
      description: '最近大纲中有多章没有结尾钩子，可能影响追读。',
    })
  }
  if (input.acceptedChapterNo > 0 && input.acceptedChapterNo % 25 === 0) {
    risks.push({
      level: 'info',
      title: '到达创作分析节点',
      description: '建议生成一次创作分析，检查阶段节奏、主线推进和知识库缺口。',
    })
  }
  if (input.acceptedChapterNo > 0 && input.acceptedChapterNo % 50 === 0) {
    risks.push({
      level: 'info',
      title: '到达知识库复盘节点',
      description: '建议补充世界设定、人物变化、禁止事项和阶段目标。',
    })
  }
  if (!input.hasMemory) {
    risks.push({
      level: 'info',
      title: '记忆数据尚未生成',
      description: '接受章节后才会生成摘要、事件、人物状态、伏笔和时间态。',
    })
  }
  return risks.slice(0, 7)
}

export class DashboardService {
  async getProjectDashboard(projectId: string): Promise<DashboardDto> {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

    const settings = await llmConfigStore.getActiveConfig()
    const modelReady = settings.provider === 'mock' || Boolean(settings.apiKey)
    const acceptedChapterNoFromChapters = project.chapters
      .filter((chapter: any) => chapter.status === 'FINAL' || Boolean(chapter.finalContent))
      .reduce((max: any, chapter: any) => Math.max(max, chapter.chapterNo), 0)
    const acceptedChapterNo = project.status === 'READY_FOR_NEXT_CHAPTER'
      ? Math.max(acceptedChapterNoFromChapters, project.lastAcceptedChapterNo || 0)
      : acceptedChapterNoFromChapters
    const generatedChapterNo = Math.max(project.chapters.reduce((max: any, chapter: any) => Math.max(max, chapter.chapterNo), 0), project.lastGeneratedChapterNo || 0)
    const currentChapterNo = Math.max(1, generatedChapterNo || acceptedChapterNo + 1)
    const targetChapterNo = project.status === 'READY_FOR_NEXT_CHAPTER' ? Math.max(1, acceptedChapterNo + 1) : currentChapterNo
    const currentChapter = project.chapters.find((chapter: any) => chapter.chapterNo === currentChapterNo)
    // Fetch content presence for current chapter separately to avoid loading all chapter text
    const currentChapterContent = currentChapter
      ? await chapterRepository.findById(currentChapter.id, { content: true, polishedContent: true } as Record<string, boolean>)
      : null
    const nextOutline = project.outlines.find((outline: any) => outline.chapterNo === targetChapterNo)
    const recentOutlines = project.outlines
      .filter((outline: any) => outline.chapterNo >= Math.max(1, targetChapterNo - 5) && outline.chapterNo <= targetChapterNo + 5)

    const [
      latestReview,
      latestExperience,
      latestTension,
      summaries,
      eventCount,
      characterStateCount,
      openForeshadowingItems,
      resolvedForeshadowingItems,
      abandonedForeshadowingItems,
      snapshotCount,
      latestSnapshot,
      chapterVersionCount,
      liveStateCache,
      temporalState,
      recentConflictEvents,
      plannedScenes,
      draftedScenes,
      latestLoopRun,
      latestComposition,
      latestLogs,
      polishedReviewLogs,
    ] = await Promise.all([
      currentChapter
        ? reviewRepository.findByProjectAndChapterId(projectId, currentChapter.id)
        : Promise.resolve(null),
      experienceEvaluationRepository.findFirstByProjectAndChapter(projectId, currentChapterNo),
      tensionCurvePointRepository.findFirstByProject(projectId),
      chapterSummaryRepository.findByProject(projectId),
      storyEventRepository.countByProjectId(projectId),
      characterStateRepository.countByProjectId(projectId),
      foreshadowingRepository.findOpenByProject(projectId, 20),
      foreshadowingRepository.findByProject(projectId, { status: 'RESOLVED' }),
      foreshadowingRepository.findByProject(projectId, { status: 'ABANDONED' }),
      snapshotRepository.countByProject(projectId),
      snapshotRepository.findLatestByProject(projectId),
      chapterVersionRepository.countByProject(projectId),
      liveStateCacheRepository.findByProjectId(projectId),
      temporalStateRepository.findByProjectId(projectId),
      eventLogRepository.findConflictEvents(projectId, 10),
      scenePlanRepository.countByProjectAndChapter(projectId, targetChapterNo),
      sceneDraftRepository.countByProjectAndChapter(projectId, targetChapterNo),
      sceneLoopRunRepository.findFirstByProjectAndChapter(projectId, targetChapterNo),
      chapterCompositionRepository.findFirstByProjectAndChapter(projectId, targetChapterNo),
      aiLogRepository.findRecentByProject(projectId, 5),
      aiLogRepository.findPolishedReviewLogs(projectId, 20),
    ])

    const summaryCount = summaries.length
    const resolvedForeshadowingCount = resolvedForeshadowingItems.length
    const abandonedForeshadowingCount = abandonedForeshadowingItems.length

    if (
      project.status === 'CHAPTER_POST_PROCESSING' &&
      currentChapter?.status === 'FINAL' &&
      summaryCount > 0 &&
      (liveStateCache || eventCount > 0 || characterStateCount > 0)
    ) {
      await projectRepository.update(projectId, {
        status: 'READY_FOR_NEXT_CHAPTER',
        currentStage: 'READY_FOR_NEXT_CHAPTER',
        lastAcceptedChapterNo: Math.max(acceptedChapterNo, currentChapterNo),
      })
      project.status = 'READY_FOR_NEXT_CHAPTER'
      project.currentStage = 'READY_FOR_NEXT_CHAPTER'
      project.lastAcceptedChapterNo = Math.max(acceptedChapterNo, currentChapterNo)
    }

    const outlineProgress = buildOutlineProgress({
      outlines: project.outlines,
      chapters: project.chapters,
      acceptedChapterNo,
      generatedChapterNo,
      targetChapterNo,
    })
    const recovery = project.status === 'FAILED' ? await workflowRecoveryService.inferProjectStatus(projectId) : null
    const recoverableFailure = recovery?.recoverable && recovery.inferredStatus !== 'FAILED'
      ? { inferredStatus: recovery.inferredStatus, reason: recovery.reason, chapterNo: recovery.chapterNo }
      : undefined

    const nextAction = getNextAction({
      project,
      modelReady,
      hasConcepts: project.concepts.length > 0,
      hasSelectedConcept: Boolean(project.selectedConceptId),
      hasSetting: Boolean(project.worldSetting),
      hasCharacters: project.characters.length > 0,
      hasOutline: project.outlines.length > 0,
      currentChapterNo,
      targetChapterNo,
      hasTargetOutline: Boolean(nextOutline),
      recoverableFailure,
      latestChapterStatus: currentChapter?.status,
    })

    const hasMemory = summaryCount + eventCount + characterStateCount + openForeshadowingItems.length + resolvedForeshadowingCount > 0
    const parsedTemporalConflicts = parseJsonField(temporalState?.activeConflicts, [])
      .map((item: any) => normalizeConflict({ ...item, source: 'temporal' }))
      .filter(Boolean)
    const eventConflicts = recentConflictEvents.map((event) => normalizeConflict({
      title: event.title,
      status: event.eventType === 'CONFLICT_RESOLVE' ? 'resolved' : 'active',
      detail: event.detail,
      chapterNo: event.chapterNo,
      source: 'event_log',
      eventType: event.eventType,
    })).filter(Boolean)
    const outlineConflicts = recentOutlines
      .filter((outline: any) => outline.conflict?.trim())
      .map((outline: any) => normalizeConflict({
        title: outline.chapterTitle ? `第 ${outline.chapterNo} 章大纲冲突：${outline.chapterTitle}` : `第 ${outline.chapterNo} 章大纲冲突`,
        status: 'planned',
        detail: outline.conflict,
        chapterNo: outline.chapterNo,
        source: 'outline',
      }))
      .filter(Boolean)
    const activeConflicts = parsedTemporalConflicts.length > 0
      ? parsedTemporalConflicts
      : eventConflicts.filter((item) => item?.status !== 'resolved')
    const displayConflicts = activeConflicts.length > 0 ? activeConflicts : outlineConflicts
    const recentMissingConflictCount = recentOutlines.filter((outline: any) => !outline.conflict?.trim()).length
    const recentMissingHookCount = recentOutlines.filter((outline: any) => !outline.hook?.trim()).length
    const recentMissingForeshadowingCount = recentOutlines.filter((outline: any) => !outline.foreshadowing?.trim()).length
    const latestOutlineWithHook = [...project.outlines].reverse().find((outline: any) => outline.chapterNo <= targetChapterNo && outline.hook?.trim())
    const polishedReview = polishedReviewLogs
      .map((log) => parseJsonField(log.parsedResult, null))
      .find((data) => data && Number(data.chapterNo) === currentChapterNo && data.reviewTarget === 'polished')
    const reviewScore = normalizeScore(latestReview?.overallScore)
    const polishedReviewScore = normalizeScore(polishedReview?.overallScore)
    // Use polished review score when available — it reflects the quality of the adopted version
    const effectiveReviewScore = polishedReviewScore ?? reviewScore
    const experienceScore = normalizeScore(latestExperience?.overallScore)
    const tensionScore = normalizeScore(latestTension?.overallTension)

    const risks = buildRisks({
      projectStatus: project.status,
      modelReady,
      reviewScore: effectiveReviewScore,
      experienceScore,
      tensionScore,
      openForeshadowingCount: openForeshadowingItems.length,
      acceptedChapterNo,
      hasMemory,
      nextOutlineReady: outlineProgress.nextOutlineReady,
      recentMissingConflictCount,
      recentMissingHookCount,
      recentMissingForeshadowingCount,
      recoverableFailureReason: recoverableFailure?.reason,
    })
    const issues = risks.filter((risk) => risk.level !== 'info').map((risk) => risk.title)
    const sceneStatus = plannedScenes === 0
      ? '未规划'
      : latestComposition
        ? '已合成'
        : latestLoopRun?.status || '规划中'

    return {
      project: toProjectDto(project),
      model: {
        provider: settings.provider,
        model: settings.model,
        baseUrl: settings.baseUrl,
        ready: modelReady,
        hasApiKey: Boolean(settings.apiKey),
      },
      currentChapter: currentChapter
        ? {
            id: currentChapter.id,
            chapterNo: currentChapter.chapterNo,
            title: currentChapter.title,
            status: currentChapter.status,
            wordCount: currentChapter.wordCount ?? undefined,
            hasContent: Boolean(currentChapterContent?.content),
            hasPolishedContent: Boolean(currentChapterContent?.polishedContent),
            hasFinalContent: Boolean(currentChapter.finalContent),
            updatedAt: currentChapter.updatedAt.toISOString(),
          }
        : undefined,
      nextAction,
      secondaryActions: [
        action('OPEN_OUTLINE', '查看大纲', '编辑章节目标、冲突、伏笔和钩子。', true, `/projects/${projectId}/outline`),
        action('OPEN_KNOWLEDGE', '补充知识库', '添加世界设定、人物禁忌、阶段目标和风格样本。', true, '/knowledge'),
        currentChapter
          ? action(
              'OPEN_CHAPTER',
              '查看章节详情',
              '查看正文、自检、版本历史和场景细节。',
              true,
              `/projects/${projectId}/chapters/${currentChapter.chapterNo}`,
            )
          : action('OPEN_PROJECTS', '切换项目', '回到项目列表继续其他作品。', true, '/projects'),
      ],
      longformProgress: { ...buildLongformProgress(acceptedChapterNo, generatedChapterNo), currentChapterNo: targetChapterNo },
      qualityRisk: {
        reviewScore,
        polishedReviewScore,
        effectiveReviewScore,
        reviewScoreSource: polishedReviewScore ? 'polished' : 'original',
        reviewChapterNo: latestReview ? currentChapterNo : undefined,
        currentChapterNo,
        currentChapterReviewed: Boolean(latestReview),
        hasPolishedReview: Boolean(polishedReview),
        experienceScore,
        experienceChapterNo: latestExperience ? currentChapterNo : undefined,
        tensionScore,
        tensionChapterNo: latestTension?.chapterNo ?? undefined,
        tensionIsCurrentChapter: latestTension ? latestTension.chapterNo === currentChapterNo : undefined,
        scoreScale: '0-100',
        openForeshadowingCount: openForeshadowingItems.length,
        needsAttention: risks.some((risk) => risk.level === 'warning' || risk.level === 'danger'),
        issues,
      },
      memoryHealth: {
        acceptedChapterNo,
        summaryCount,
        eventCount,
        characterStateCount,
        openForeshadowingCount: openForeshadowingItems.length,
        resolvedForeshadowingCount,
        snapshotCount,
        lastSnapshotChapter: latestSnapshot?.chapterNo,
        chapterVersionCount,
        hasLiveStateCache: Boolean(liveStateCache),
        postProcessStatus: project.status === 'CHAPTER_POST_PROCESSING_FAILED' ? 'FAILED' : hasMemory ? 'READY' : 'EMPTY',
        emptyReason: hasMemory ? undefined : '接受章节后才会写入长期记忆。',
      },
      generationMode: recommendMode(nextOutline, targetChapterNo),
      sceneSummary: {
        chapterNo: targetChapterNo,
        plannedScenes,
        draftedScenes,
        completedScenes: latestLoopRun?.completedScenes ?? draftedScenes,
        repairedScenes: latestLoopRun?.repairedScenes ?? 0,
        failedScenes: latestLoopRun?.failedScenes ?? 0,
        composed: Boolean(latestComposition),
        latestStatus: latestLoopRun?.status,
      },
      outlineProgress,
      statusMatrix: {
        projectStatus: project.status,
        projectStatusLabel: recoverableFailure ? '状态异常，可恢复' : statusLabel(project.status),
        currentStage: project.currentStage,
        currentChapterStatus: currentChapter?.status,
        currentChapterStatusLabel: statusLabel(currentChapter?.status),
        postProcessStatus: project.status === 'CHAPTER_POST_PROCESSING_FAILED'
          ? '失败'
          : project.status === 'CHAPTER_POST_PROCESSING'
            ? '写入中'
            : hasMemory
              ? '正常'
              : '未生成',
        memoryStatus: hasMemory ? '已写入' : '接受章节后生成',
        sceneStatus,
      },
      storyHealth: {
        activeConflictCount: displayConflicts.length,
        activeConflicts: displayConflicts.slice(0, 8),
        openForeshadowing: openForeshadowingItems.map((item) => ({
          id: item.id,
          content: item.content,
          status: item.status,
          importance: item.importance,
          createdChapterNo: item.createdChapterNo,
          expectedResolveChapterNo: item.expectedResolveChapterNo ?? undefined,
          resolvedChapterNo: item.resolvedChapterNo ?? undefined,
          relatedCharacters: item.relatedCharacters ?? undefined,
        })),
        resolvedForeshadowingCount,
        abandonedForeshadowingCount,
        latestHook: latestOutlineWithHook?.hook ?? undefined,
        nextOutlineHook: nextOutline?.hook ?? undefined,
        recentMissingConflictCount,
        recentMissingHookCount,
        recentMissingForeshadowingCount,
      },
      risks,
      previews: {
        concepts: project.concepts.slice(0, 3).map((concept: any) => ({
          id: concept.id,
          title: concept.title,
          selected: concept.id === project.selectedConceptId,
          summary: concept.summary,
        })),
        worldSetting: project.worldSetting
          ? {
              worldview: project.worldSetting.worldview,
              powerSystem: project.worldSetting.powerSystem ?? undefined,
            }
          : undefined,
        characters: project.characters.slice(0, 5).map((character: any) => ({
          id: character.id,
          name: character.name,
          role: character.role,
          goal: character.goal ?? undefined,
        })),
        nextOutline: nextOutline
          ? {
              id: nextOutline.id,
              chapterNo: nextOutline.chapterNo,
              chapterTitle: nextOutline.chapterTitle,
              chapterGoal: nextOutline.chapterGoal ?? undefined,
              mainEvent: nextOutline.mainEvent ?? undefined,
              conflict: nextOutline.conflict ?? undefined,
              foreshadowing: nextOutline.foreshadowing ?? undefined,
              hook: nextOutline.hook ?? undefined,
              expectedWordCount: nextOutline.expectedWordCount ?? undefined,
            }
          : undefined,
        latestLogs: latestLogs.map((log) => ({
          id: log.id,
          stage: log.stage,
          modelName: log.modelName ?? undefined,
          success: log.success,
          errorMessage: log.errorMessage ?? undefined,
          durationMs: log.durationMs ?? undefined,
          createdAt: log.createdAt.toISOString(),
        })),
      },
    }
  }
}

export const dashboardService = new DashboardService()
