import {
  DashboardDto,
  DashboardRiskDto,
  GenerationModeRecommendation,
  LongformProgress,
  NextBestAction,
  ProjectDto,
} from '@novel-agent/shared'
import { prisma } from '../lib/prisma'
import { AppError, ErrorCode } from '../utils/errors'
import { llmConfigStore } from './LLMConfigStore'

const TARGET_CHAPTER_COUNT = 500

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
  hasCurrentChapter: boolean
  hasTargetOutline: boolean
}): NextBestAction {
  const { project } = input
  if (!input.modelReady) {
    return action('CONFIGURE_MODEL', '配置并测试模型', '先确认模型连接可用，再开始真实生成。', true, '/settings')
  }
  if (!input.hasConcepts || project.status === 'INIT' || project.status === 'FAILED') {
    return action('GENERATE_CONCEPTS', '生成创意方案', '系统会根据项目题材、风格和种子想法生成候选创意。')
  }
  if (!input.hasSelectedConcept || project.status === 'CONCEPT_GENERATED') {
    return action('SELECT_CONCEPT', '选择创意方案', '先确认主卖点和主角方向，再继续生成世界观。')
  }
  if (!input.hasSetting || project.status === 'CONCEPT_SELECTED') {
    return action('GENERATE_SETTING', '生成世界观', '补齐世界规则、力量体系、阵营和冲突来源。')
  }
  if (!input.hasCharacters || project.status === 'SETTING_GENERATED') {
    return action('GENERATE_CHARACTERS', '生成人物卡', '生成主角、关键配角和反派的人设与成长线。')
  }
  if (!input.hasOutline || project.status === 'CHARACTER_GENERATED') {
    return action('GENERATE_OUTLINE', '生成大纲', '生成章节路线，后续每章会按大纲推进。')
  }
  if (project.status === 'OUTLINE_GENERATED') {
    if (!input.hasTargetOutline) {
      return action('EXTEND_OUTLINE', '生成后续大纲', '下一章还没有大纲，请先扩展后续章节路线。', true, undefined, {
        startChapterNo: input.targetChapterNo,
        count: 30,
      })
    }
    return action('GENERATE_CHAPTER', '生成当前章节', '建议先看本章大纲，再选择普通或场景级生成。', true, undefined, {
      chapterNo: input.targetChapterNo,
    })
  }
  if (project.status === 'CHAPTER_GENERATED') {
    return action('REVIEW_CHAPTER', '自检当前章节', '检查人物一致性、世界观、节奏、爽点、伏笔和结尾钩子。', true, undefined, {
      chapterNo: input.currentChapterNo,
    })
  }
  if (project.status === 'CHAPTER_REVIEWED') {
    return action('POLISH_CHAPTER', '润色当前章节', '根据自检问题生成优化版正文。', true, undefined, { chapterNo: input.currentChapterNo })
  }
  if (project.status === 'CHAPTER_POLISHED') {
    return action('ACCEPT_CHAPTER', '接受并写入记忆', '接受后会写入摘要、事件、人物状态、伏笔、时间态和版本。', true, undefined, {
      chapterNo: input.currentChapterNo,
    })
  }
  if (project.status === 'CHAPTER_POST_PROCESSING_FAILED') {
    return action('RETRY_POST_PROCESS', '重试记忆写入', '章节正文已完成，但长期记忆写入失败，需要先重试。', true, undefined, {
      chapterNo: input.currentChapterNo,
    })
  }
  if (project.status === 'READY_FOR_NEXT_CHAPTER') {
    if (!input.hasTargetOutline) {
      return action('EXTEND_OUTLINE', '生成后续大纲', '下一章还没有大纲，请先生成下一批章节路线，再继续正文。', true, undefined, {
        startChapterNo: input.targetChapterNo,
        count: 30,
      })
    }
    return action('GENERATE_NEXT_CHAPTER', '生成下一章', '继续按大纲推进下一章，生成后再自检、润色和接受。')
  }
  return action('VIEW_DETAILS', '查看当前详情', '当前状态需要查看深度页面确认。', true, `/projects/${project.id}/chapters/${input.currentChapterNo}`)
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
  if (chapterNo % 50 === 0) reasons.push('阶段节点适合使用场景级生成，方便做冲突和伏笔收束。')
  if (outline?.expectedWordCount && outline.expectedWordCount >= 3000) reasons.push('预计字数较长，场景级生成更容易控制节奏。')
  const matched = keywords.filter((keyword) => haystack.includes(keyword))
  if (matched.length > 0) reasons.push(`大纲包含高复杂度关键词：${matched.slice(0, 3).join('、')}。`)
  if (reasons.length === 0) reasons.push('本章复杂度较低，普通生成更快，适合过渡章或信息推进章。')
  const recommendedMode = reasons.some((item) => !item.includes('普通生成更快')) ? 'scene' : 'normal'
  return {
    recommendedMode,
    label: recommendedMode === 'scene' ? '建议使用场景级生成' : '建议使用普通生成',
    reasons,
    chapterNo,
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
  if (input.reviewScore !== undefined && input.reviewScore !== null && input.reviewScore < 75) {
    risks.push({
      level: 'warning',
      title: '自检分偏低',
      description: `最近章节自检分 ${input.reviewScore}，建议先润色或重写关键段落。`,
    })
  }
  if (input.experienceScore !== undefined && input.experienceScore !== null && input.experienceScore < 75) {
    risks.push({
      level: 'warning',
      title: '经验评分偏低',
      description: `最近章节经验分 ${input.experienceScore}，爽点、冲突或商业节奏可能不足。`,
    })
  }
  if (input.tensionScore !== undefined && input.tensionScore !== null && input.tensionScore < 55) {
    risks.push({
      level: 'warning',
      title: '张力偏弱',
      description: `最近张力值 ${input.tensionScore}，可以补充冲突、危机或结尾钩子。`,
    })
  }
  if (input.openForeshadowingCount >= 12) {
    risks.push({
      level: 'warning',
      title: '未回收伏笔较多',
      description: `当前还有 ${input.openForeshadowingCount} 个开放伏笔，长篇继续推进前建议安排回收。`,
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
  return risks.slice(0, 5)
}

export class DashboardService {
  async getProjectDashboard(projectId: string): Promise<DashboardDto> {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: {
        concepts: { orderBy: { createdAt: 'asc' } },
        worldSetting: true,
        characters: { orderBy: { createdAt: 'asc' } },
        outlines: { orderBy: { chapterNo: 'asc' } },
        chapters: { orderBy: { chapterNo: 'asc' } },
      },
    })
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

    const settings = await llmConfigStore.getActiveConfig()
    const modelReady = settings.provider === 'mock' || Boolean(settings.apiKey)
    const acceptedChapterNoFromChapters = project.chapters
      .filter((chapter) => chapter.status === 'FINAL' || Boolean(chapter.finalContent))
      .reduce((max, chapter) => Math.max(max, chapter.chapterNo), 0)
    const acceptedChapterNo = project.status === 'READY_FOR_NEXT_CHAPTER'
      ? Math.max(acceptedChapterNoFromChapters, project.lastAcceptedChapterNo || 0)
      : acceptedChapterNoFromChapters
    const generatedChapterNo = Math.max(project.chapters.reduce((max, chapter) => Math.max(max, chapter.chapterNo), 0), project.lastGeneratedChapterNo || 0)
    const currentChapterNo = Math.max(1, generatedChapterNo || acceptedChapterNo + 1)
    const targetChapterNo = project.status === 'READY_FOR_NEXT_CHAPTER' ? Math.max(1, acceptedChapterNo + 1) : currentChapterNo
    const currentChapter = project.chapters.find((chapter) => chapter.chapterNo === currentChapterNo)
    const nextOutline = project.outlines.find((outline) => outline.chapterNo === targetChapterNo)

    const [
      latestReview,
      latestExperience,
      latestTension,
      summaryCount,
      eventCount,
      characterStateCount,
      openForeshadowingCount,
      resolvedForeshadowingCount,
      snapshotCount,
      latestSnapshot,
      chapterVersionCount,
      liveStateCache,
      plannedScenes,
      draftedScenes,
      latestLoopRun,
      latestComposition,
      latestLogs,
    ] = await Promise.all([
      currentChapter
        ? prisma.chapterReview.findFirst({
            where: { projectId, chapterId: currentChapter.id },
            orderBy: { createdAt: 'desc' },
          })
        : Promise.resolve(null),
      prisma.experienceEvaluation.findFirst({
        where: { projectId, chapterNo: currentChapterNo },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tensionCurvePoint.findFirst({
        where: { projectId },
        orderBy: { chapterNo: 'desc' },
      }),
      prisma.chapterSummary.count({ where: { projectId } }),
      prisma.storyEvent.count({ where: { projectId } }),
      prisma.characterState.count({ where: { projectId } }),
      prisma.foreshadowingItem.count({ where: { projectId, status: 'OPEN' } }),
      prisma.foreshadowingItem.count({ where: { projectId, status: 'RESOLVED' } }),
      prisma.stateSnapshot.count({ where: { projectId } }),
      prisma.stateSnapshot.findFirst({ where: { projectId }, orderBy: { chapterNo: 'desc' } }),
      prisma.chapterVersion.count({ where: { projectId } }),
      prisma.liveStateCache.findUnique({ where: { projectId } }),
      prisma.scenePlan.count({ where: { projectId, chapterNo: targetChapterNo } }),
      prisma.sceneDraft.count({ where: { projectId, chapterNo: targetChapterNo } }),
      prisma.sceneLoopRun.findFirst({
        where: { projectId, chapterNo: targetChapterNo },
        orderBy: { startedAt: 'desc' },
      }),
      prisma.chapterComposition.findFirst({
        where: { projectId, chapterNo: targetChapterNo },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.aiGenerationLog.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ])

    if (
      project.status === 'CHAPTER_POST_PROCESSING' &&
      currentChapter?.status === 'FINAL' &&
      summaryCount > 0 &&
      (liveStateCache || eventCount > 0 || characterStateCount > 0)
    ) {
      await prisma.novelProject.update({
        where: { id: projectId },
        data: {
          status: 'READY_FOR_NEXT_CHAPTER',
          currentStage: 'READY_FOR_NEXT_CHAPTER',
          lastAcceptedChapterNo: Math.max(acceptedChapterNo, currentChapterNo),
        },
      })
      project.status = 'READY_FOR_NEXT_CHAPTER'
      project.currentStage = 'READY_FOR_NEXT_CHAPTER'
      project.lastAcceptedChapterNo = Math.max(acceptedChapterNo, currentChapterNo)
    }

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
      hasCurrentChapter: Boolean(currentChapter),
      hasTargetOutline: Boolean(nextOutline),
    })

    const hasMemory = summaryCount + eventCount + characterStateCount + openForeshadowingCount + resolvedForeshadowingCount > 0
    const risks = buildRisks({
      projectStatus: project.status,
      modelReady,
      reviewScore: latestReview?.overallScore,
      experienceScore: latestExperience?.overallScore,
      tensionScore: latestTension?.overallTension,
      openForeshadowingCount,
      acceptedChapterNo,
      hasMemory,
    })
    const issues = risks.filter((risk) => risk.level !== 'info').map((risk) => risk.title)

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
            hasContent: Boolean(currentChapter.content),
            hasPolishedContent: Boolean(currentChapter.polishedContent),
            hasFinalContent: Boolean(currentChapter.finalContent),
            updatedAt: currentChapter.updatedAt.toISOString(),
          }
        : undefined,
      nextAction,
      secondaryActions: [
        action('OPEN_OUTLINE', '查看大纲', '编辑章节目标、冲突和钩子。', true, `/projects/${projectId}/outline`),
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
        reviewScore: latestReview?.overallScore ?? undefined,
        experienceScore: latestExperience?.overallScore ?? undefined,
        tensionScore: latestTension?.overallTension ?? undefined,
        openForeshadowingCount,
        needsAttention: risks.some((risk) => risk.level === 'warning' || risk.level === 'danger'),
        issues,
      },
      memoryHealth: {
        acceptedChapterNo,
        summaryCount,
        eventCount,
        characterStateCount,
        openForeshadowingCount,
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
      risks,
      previews: {
        concepts: project.concepts.slice(0, 3).map((concept) => ({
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
        characters: project.characters.slice(0, 5).map((character) => ({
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
