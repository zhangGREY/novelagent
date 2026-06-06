import {
  ApplyRiskSuggestionResult,
  RiskSuggestionActionType,
  RiskSuggestionDto,
} from '@novel-agent/shared'
import { prisma } from '../lib/prisma'
import { AppError, ErrorCode } from '../utils/errors'
import { orchestrator } from './NovelOrchestrator'

type ProjectWithWorkflow = Awaited<ReturnType<typeof loadProjectWorkflow>>
type SuggestionSeed = Omit<RiskSuggestionDto, 'id'>

const OPEN_FORESHADOWING_THRESHOLD = 12

function actionId(actionType: RiskSuggestionActionType, riskCode: string) {
  return `${riskCode}:${actionType}`
}

function appendField(current: string | null | undefined, addition: string) {
  const trimmed = current?.trim()
  if (!trimmed) return addition
  if (trimmed.includes(addition)) return trimmed
  return `${trimmed}\n${addition}`
}

function chapterLabel(chapterNo?: number | null) {
  return chapterNo ? `第 ${chapterNo} 章` : '当前章节'
}

function foreshadowingLabel(item: any) {
  const content = String(item?.content || '').trim()
  return content.length > 60 ? content.slice(0, 60) + '...' : content || '未命名伏笔'
}

function sortForeshadowing(a: any, b: any) {
  const expectedA = a.expectedResolveChapterNo ?? Number.MAX_SAFE_INTEGER
  const expectedB = b.expectedResolveChapterNo ?? Number.MAX_SAFE_INTEGER
  return (b.importance ?? 0) - (a.importance ?? 0) || expectedA - expectedB || (a.createdChapterNo ?? 0) - (b.createdChapterNo ?? 0)
}

function buildSuggestion(seed: SuggestionSeed): RiskSuggestionDto {
  return {
    ...seed,
    id: actionId(seed.actionType, seed.riskCode),
  }
}

async function loadProjectWorkflow(projectId: string) {
  const project = await prisma.novelProject.findUnique({
    where: { id: projectId },
    include: {
      outlines: { orderBy: { chapterNo: 'asc' } },
      chapters: { orderBy: { chapterNo: 'asc' } },
    },
  })
  if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

  const currentChapterNo = project.lastGeneratedChapterNo || project.lastAcceptedChapterNo || project.chapters[project.chapters.length - 1]?.chapterNo || 1
  const latestChapter = project.chapters
    .slice()
    .sort((a, b) => b.chapterNo - a.chapterNo)[0]
  const latestReview = latestChapter
    ? await prisma.chapterReview.findFirst({
        where: { projectId, chapterId: latestChapter.id },
        orderBy: { createdAt: 'desc' },
      })
    : null
  const openForeshadowing = await prisma.foreshadowingItem.findMany({
    where: { projectId, status: 'OPEN' },
    orderBy: [{ importance: 'desc' }, { createdChapterNo: 'asc' }],
    take: 50,
  })
  const generatedChapterNos = new Set(project.chapters.map((chapter) => chapter.chapterNo))
  const nextChapterNo = (project.lastAcceptedChapterNo || 0) + 1
  const nextOutline = project.outlines.find((outline) => outline.chapterNo >= nextChapterNo && !generatedChapterNos.has(outline.chapterNo))
    || project.outlines.find((outline) => outline.chapterNo === nextChapterNo)
  const futureOutlines = project.outlines
    .filter((outline) => outline.chapterNo >= nextChapterNo && !generatedChapterNos.has(outline.chapterNo))
    .slice(0, 3)

  return {
    project,
    latestChapter,
    latestReview,
    currentChapterNo,
    nextChapterNo,
    nextOutline,
    futureOutlines,
    openForeshadowing: openForeshadowing.sort(sortForeshadowing),
  }
}

function lowReviewSuggestions(ctx: ProjectWithWorkflow): RiskSuggestionDto[] {
  const score = ctx.latestReview?.overallScore
  if (score === null || score === undefined || score >= 75) return []
  const chapterNo = ctx.latestChapter?.chapterNo || ctx.currentChapterNo
  const suggestions: RiskSuggestionDto[] = []
  const canPolish = ctx.project.status === 'CHAPTER_REVIEWED' && ['REVIEWED', 'DRAFT'].includes(ctx.latestChapter?.status || '')

  suggestions.push(buildSuggestion({
    riskCode: 'LOW_REVIEW_SCORE',
    riskTitle: '自检分偏低',
    title: '按自检问题润色本章',
    category: '立即修复',
    recommended: canPolish,
    explanation: `最近章节自检分为 ${score}，说明人物、节奏、冲突或结尾钩子至少有一项需要修正。`,
    reason: canPolish ? '当前章节已经完成自检，还没有润色，这是最直接、影响范围最小的修复方式。' : '只有项目处于“待润色”时，系统才能自动调用润色接口。',
    impact: `调用模型润色${chapterLabel(chapterNo)}，生成优化版正文，不覆盖原文，也不自动接受。`,
    expectedEffect: '提升本章节奏、冲突强度和结尾钩子，完成后请打开章节详情检查优化版。',
    requiresModel: true,
    actionType: 'POLISH_CURRENT_CHAPTER',
    buttonLabel: '润色本章',
    enabled: canPolish,
    disabledReason: canPolish ? undefined : `当前项目状态为 ${ctx.project.status}，不能直接润色。`,
    route: `/projects/${ctx.project.id}/chapters/${chapterNo}`,
    payload: { chapterNo, score },
    previewChanges: [
      `调用润色接口处理${chapterLabel(chapterNo)}`,
      '保留原文，生成 polishedContent 优化版',
      '润色完成后项目进入“待接受”状态',
    ],
  }))

  suggestions.push(buildSuggestion({
    riskCode: 'LOW_REVIEW_SCORE',
    riskTitle: '自检分偏低',
    title: '查看优化版并决定是否接受',
    category: '查看详情',
    recommended: ctx.project.status === 'CHAPTER_POLISHED',
    explanation: '如果本章已经润色，下一步不是继续改大纲，而是检查优化版是否达到你的要求。',
    reason: '已润色未接受时，正文还没有写入长期记忆，应该先完成作者确认。',
    impact: '打开章节详情页，查看原文和优化版对比。',
    expectedEffect: '确认无误后接受章节，后处理会写入摘要、事件、人物状态和伏笔数据。',
    requiresModel: false,
    actionType: 'OPEN_CHAPTER_DETAIL',
    buttonLabel: '打开章节详情',
    enabled: Boolean(ctx.latestChapter),
    disabledReason: ctx.latestChapter ? undefined : '当前还没有章节正文。',
    route: `/projects/${ctx.project.id}/chapters/${chapterNo}`,
    payload: { chapterNo },
    previewChanges: ['不修改数据', '跳转到章节详情页查看优化版、版本和自检结果'],
  }))

  suggestions.push(buildSuggestion({
    riskCode: 'LOW_REVIEW_SCORE',
    riskTitle: '自检分偏低',
    title: '把问题修复到下一章大纲',
    category: '安排到后续章节',
    recommended: ctx.project.status === 'READY_FOR_NEXT_CHAPTER',
    explanation: '已接受章节不直接重写正文，更稳妥的做法是把低分原因转成下一章写作要求。',
    reason: ctx.nextOutline ? '下一章已有大纲，可以直接补强冲突、节奏和结尾钩子。' : '需要先扩展后续大纲，才能把修复要求写进去。',
    impact: ctx.nextOutline ? `修改${chapterLabel(ctx.nextOutline.chapterNo)}大纲的主要事件、冲突和钩子。` : '不会修改已接受正文。',
    expectedEffect: '下一章生成时会显式承接本章问题，减少连续低分。',
    requiresModel: false,
    actionType: 'PATCH_NEXT_OUTLINE',
    buttonLabel: '补强下一章大纲',
    enabled: Boolean(ctx.nextOutline),
    disabledReason: ctx.nextOutline ? undefined : '下一章还没有大纲，请先扩展大纲。',
    route: ctx.nextOutline ? `/projects/${ctx.project.id}/outline` : undefined,
    payload: { chapterNo: ctx.nextOutline?.chapterNo, score },
    previewChanges: ctx.nextOutline ? [
      `修改第 ${ctx.nextOutline.chapterNo} 章大纲`,
      '在冲突字段加入“承接上章低分问题，强化正面对抗或选择压力”',
      '在钩子字段加入“用明确悬念收束本章”',
    ] : ['暂无可修改的大纲'],
  }))

  suggestions.push(buildSuggestion({
    riskCode: 'LOW_REVIEW_SCORE',
    riskTitle: '自检分偏低',
    title: '新增写作规则，避免后续重复低分',
    category: '安排到后续章节',
    recommended: false,
    explanation: '把本次低分原因写入项目知识库，后续生成和润色可作为长期约束。',
    reason: '适合连续出现同类问题时使用，例如冲突弱、节奏拖、结尾没有追读钩子。',
    impact: '新增一条项目级知识库规则，不修改已有章节和大纲。',
    expectedEffect: '后续生成上下文会更容易引用这条规则，减少重复问题。',
    requiresModel: false,
    actionType: 'CREATE_KNOWLEDGE_RULE',
    buttonLabel: '写入质量规则',
    enabled: true,
    payload: { score },
    previewChanges: [
      '新增项目知识库条目：章节质量修复规则',
      `记录最近自检分 ${score} 的问题处理要求`,
    ],
  }))

  return suggestions
}

function foreshadowingSuggestions(ctx: ProjectWithWorkflow): RiskSuggestionDto[] {
  if (ctx.openForeshadowing.length < OPEN_FORESHADOWING_THRESHOLD) return []
  const top = ctx.openForeshadowing[0]
  const topThree = ctx.openForeshadowing.slice(0, 3)
  const nextEnabled = Boolean(ctx.nextOutline && top)
  const futureEnabled = ctx.futureOutlines.length > 0 && topThree.length > 0

  return [
    buildSuggestion({
      riskCode: 'TOO_MANY_OPEN_FORESHADOWING',
      riskTitle: '未回收伏笔较多',
      title: '下一章回收一个高优先级伏笔',
      category: '安排到后续章节',
      recommended: nextEnabled,
      explanation: `当前还有 ${ctx.openForeshadowing.length} 个开放伏笔，数量过多会让长篇线索失控。`,
      reason: top ? `优先处理重要度 ${top.importance} 的伏笔：“${foreshadowingLabel(top)}”。` : '当前没有可安排的开放伏笔。',
      impact: ctx.nextOutline ? `修改第 ${ctx.nextOutline.chapterNo} 章大纲，把该伏笔写入主要事件、伏笔和结尾钩子。` : '不会修改已接受正文。',
      expectedEffect: '下一章生成时会主动处理一个老伏笔，降低线索堆积风险。',
      requiresModel: false,
      actionType: 'PATCH_NEXT_OUTLINE',
      buttonLabel: '安排到下一章',
      enabled: nextEnabled,
      disabledReason: nextEnabled ? undefined : '下一章还没有大纲，或没有可回收伏笔。',
      route: `/projects/${ctx.project.id}/outline`,
      payload: { foreshadowingIds: top ? [top.id] : [], chapterNo: ctx.nextOutline?.chapterNo },
      previewChanges: ctx.nextOutline && top ? [
        `修改第 ${ctx.nextOutline.chapterNo} 章大纲`,
        `主要事件加入回收伏笔：“${foreshadowingLabel(top)}”`,
        '钩子改为回收后引出新的疑问，避免线索断档',
      ] : ['暂无可修改的大纲'],
    }),
    buildSuggestion({
      riskCode: 'TOO_MANY_OPEN_FORESHADOWING',
      riskTitle: '未回收伏笔较多',
      title: '未来 3 章分散回收伏笔',
      category: '安排到后续章节',
      recommended: !nextEnabled && futureEnabled,
      explanation: '不要把多个伏笔挤在一章回收，分散到未来 3 章更稳定。',
      reason: `系统会选择 ${Math.min(topThree.length, ctx.futureOutlines.length)} 条高重要度伏笔，写入未生成正文的后续大纲。`,
      impact: `修改 ${ctx.futureOutlines.map((outline) => `第 ${outline.chapterNo} 章`).join('、') || '后续章节'} 的主要事件、伏笔和钩子。`,
      expectedEffect: '形成短期伏笔回收节奏，减少线索堆积。',
      requiresModel: false,
      actionType: 'PATCH_FUTURE_OUTLINES',
      buttonLabel: '安排未来 3 章',
      enabled: futureEnabled,
      disabledReason: futureEnabled ? undefined : '未来 3 章还没有可修改的大纲。',
      route: `/projects/${ctx.project.id}/outline`,
      payload: { foreshadowingIds: topThree.map((item) => item.id), chapterNos: ctx.futureOutlines.map((outline) => outline.chapterNo) },
      previewChanges: futureEnabled ? ctx.futureOutlines.slice(0, topThree.length).map((outline, index) =>
        `第 ${outline.chapterNo} 章安排：“${foreshadowingLabel(topThree[index])}”`,
      ) : ['暂无可修改的大纲'],
    }),
    buildSuggestion({
      riskCode: 'TOO_MANY_OPEN_FORESHADOWING',
      riskTitle: '未回收伏笔较多',
      title: '生成伏笔回收计划',
      category: '安排到后续章节',
      recommended: false,
      explanation: '当开放伏笔很多时，需要一条长期规则提醒后续生成按批次回收。',
      reason: '知识库规则不会直接改正文，但会作为后续上下文约束。',
      impact: '新增一条项目级知识库规则，列出高优先级伏笔和回收原则。',
      expectedEffect: '后续生成章节时更容易主动选择待回收伏笔。',
      requiresModel: false,
      actionType: 'CREATE_KNOWLEDGE_RULE',
      buttonLabel: '写入回收计划',
      enabled: true,
      payload: { foreshadowingIds: topThree.map((item) => item.id) },
      previewChanges: [
        '新增项目知识库条目：伏笔回收计划',
        ...topThree.map((item) => `纳入计划：“${foreshadowingLabel(item)}”`),
      ],
    }),
    buildSuggestion({
      riskCode: 'TOO_MANY_OPEN_FORESHADOWING',
      riskTitle: '未回收伏笔较多',
      title: '查看全部伏笔状态',
      category: '查看详情',
      recommended: false,
      explanation: '如果你想先人工判断哪些线索要保留，可以打开故事线健康页查看全部开放、已回收和废弃伏笔。',
      reason: '适合在批量修改大纲前做人工确认。',
      impact: '不修改数据，只跳转到故事线健康页。',
      expectedEffect: '帮助你决定哪些伏笔需要马上回收，哪些可以延后或废弃。',
      requiresModel: false,
      actionType: 'OPEN_STORY_HEALTH',
      buttonLabel: '查看伏笔详情',
      enabled: true,
      route: `/projects/${ctx.project.id}/diagnostics?tab=story&section=foreshadowing`,
      previewChanges: ['不修改数据', '打开故事线健康页的伏笔追踪区域'],
    }),
  ]
}

export class RiskSuggestionService {
  async list(projectId: string): Promise<RiskSuggestionDto[]> {
    const ctx = await loadProjectWorkflow(projectId)
    return [
      ...lowReviewSuggestions(ctx),
      ...foreshadowingSuggestions(ctx),
    ]
  }

  async apply(projectId: string, suggestionId: string): Promise<ApplyRiskSuggestionResult> {
    const suggestions = await this.list(projectId)
    const suggestion = suggestions.find((item) => item.id === suggestionId)
    if (!suggestion) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, '风险建议不存在或当前项目不再适用。', 404)
    }
    if (!suggestion.enabled) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, suggestion.disabledReason || '当前状态不能应用该建议。', 409)
    }
    const ctx = await loadProjectWorkflow(projectId)
    switch (suggestion.actionType) {
      case 'POLISH_CURRENT_CHAPTER':
        return this.polishCurrentChapter(ctx, suggestion)
      case 'PATCH_NEXT_OUTLINE':
        return this.patchNextOutline(ctx, suggestion)
      case 'PATCH_FUTURE_OUTLINES':
        return this.patchFutureOutlines(ctx, suggestion)
      case 'CREATE_KNOWLEDGE_RULE':
        return this.createKnowledgeRule(ctx, suggestion)
      case 'OPEN_CHAPTER_DETAIL':
      case 'OPEN_STORY_HEALTH':
        return {
          suggestionId: suggestion.id,
          actionType: suggestion.actionType,
          applied: false,
          changedOutlines: [],
          route: suggestion.route,
          message: '无需修改数据，已准备好查看入口。',
          nextStep: '打开页面后按提示检查详情。',
        }
      default:
        throw new AppError(ErrorCode.VALIDATION_ERROR, 'Unsupported risk suggestion action')
    }
  }

  private async polishCurrentChapter(ctx: ProjectWithWorkflow, suggestion: RiskSuggestionDto): Promise<ApplyRiskSuggestionResult> {
    const chapterNo = ctx.latestChapter?.chapterNo
    if (!chapterNo) throw new AppError(ErrorCode.VALIDATION_ERROR, '当前没有可润色章节。')
    await orchestrator.polishChapter(ctx.project.id, chapterNo)
    return {
      suggestionId: suggestion.id,
      actionType: suggestion.actionType,
      applied: true,
      changedOutlines: [],
      polishedChapterNo: chapterNo,
      route: `/projects/${ctx.project.id}/chapters/${chapterNo}`,
      message: `已完成第 ${chapterNo} 章润色，原文已保留，优化版已生成。`,
      nextStep: '打开章节详情，对比优化版后点击接受章节。',
    }
  }

  private async patchNextOutline(ctx: ProjectWithWorkflow, suggestion: RiskSuggestionDto): Promise<ApplyRiskSuggestionResult> {
    if (!ctx.nextOutline) throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, '下一章还没有大纲，请先扩展大纲。', 404)
    const foreshadowing = ctx.openForeshadowing[0]
    const lowReview = suggestion.riskCode === 'LOW_REVIEW_SCORE'
    const recoveryText = foreshadowing
      ? `回收伏笔：“${foreshadowingLabel(foreshadowing)}”。安排角色主动发现线索或付出代价，让回收成为本章主要推进。`
      : '承接上一章自检问题，强化正面对抗、选择压力和因果推进。'
    const hookText = foreshadowing
      ? `伏笔回收后抛出新的疑问：回收结果指向更大的危机或隐藏人物。`
      : '结尾必须留下明确追读钩子：新的危机、反转证据或下一步目标。'

    const updated = await prisma.novelOutline.update({
      where: { id: ctx.nextOutline.id },
      data: {
        mainEvent: appendField(ctx.nextOutline.mainEvent, lowReview ? '质量修复：补一场有代价的关键行动，避免只解释不推进。' : recoveryText),
        conflict: appendField(ctx.nextOutline.conflict, lowReview ? '质量修复：加入更明确的外部阻力和主角选择压力。' : '伏笔回收必须伴随阻力，避免直接揭答案。'),
        foreshadowing: appendField(ctx.nextOutline.foreshadowing, recoveryText),
        hook: appendField(ctx.nextOutline.hook, hookText),
      },
    })

    return {
      suggestionId: suggestion.id,
      actionType: suggestion.actionType,
      applied: true,
      changedOutlines: [{ id: updated.id, chapterNo: updated.chapterNo, chapterTitle: updated.chapterTitle }],
      route: `/projects/${ctx.project.id}/outline`,
      message: `已补强第 ${updated.chapterNo} 章大纲。`,
      nextStep: '回到工作台生成下一章，生成后再自检确认风险是否下降。',
    }
  }

  private async patchFutureOutlines(ctx: ProjectWithWorkflow, suggestion: RiskSuggestionDto): Promise<ApplyRiskSuggestionResult> {
    const targets = ctx.futureOutlines.slice(0, 3)
    const items = ctx.openForeshadowing.slice(0, targets.length)
    if (targets.length === 0 || items.length === 0) {
      throw new AppError(ErrorCode.OUTLINE_NOT_FOUND, '未来章节还没有可修改的大纲。', 404)
    }

    const changed = []
    for (let index = 0; index < targets.length; index += 1) {
      const outline = targets[index]
      const item = items[index]
      const text = `安排回收伏笔：“${foreshadowingLabel(item)}”。`
      const updated = await prisma.novelOutline.update({
        where: { id: outline.id },
        data: {
          mainEvent: appendField(outline.mainEvent, `${text} 让回收推动本章主要事件。`),
          foreshadowing: appendField(outline.foreshadowing, `${text} 不直接标记已回收，等待章节接受后的后处理确认。`),
          hook: appendField(outline.hook, `伏笔回收后引出新的追读疑问，避免本章收束过平。`),
        },
      })
      changed.push({ id: updated.id, chapterNo: updated.chapterNo, chapterTitle: updated.chapterTitle })
    }

    return {
      suggestionId: suggestion.id,
      actionType: suggestion.actionType,
      applied: true,
      changedOutlines: changed,
      route: `/projects/${ctx.project.id}/outline`,
      message: `已把 ${changed.length} 条伏笔分散安排到后续大纲。`,
      nextStep: '按章节顺序继续生成，接受章节后系统会根据正文判断伏笔是否真正回收。',
    }
  }

  private async createKnowledgeRule(ctx: ProjectWithWorkflow, suggestion: RiskSuggestionDto): Promise<ApplyRiskSuggestionResult> {
    const isForeshadowing = suggestion.riskCode === 'TOO_MANY_OPEN_FORESHADOWING'
    const topItems = ctx.openForeshadowing.slice(0, 5)
    const content = isForeshadowing
      ? [
          '伏笔回收规则：后续每 1-3 章至少处理一个高重要度开放伏笔，回收时必须产生新的行动结果、角色认知变化或更大的危机。',
          '优先关注：',
          ...topItems.map((item) => `- 重要度 ${item.importance}，${chapterLabel(item.createdChapterNo)}埋设：${foreshadowingLabel(item)}`),
        ].join('\n')
      : [
          `章节质量规则：最近章节自检分 ${ctx.latestReview?.overallScore ?? '偏低'}。后续生成必须强化冲突、节奏和结尾钩子。`,
          '每章至少包含：明确阻力、主角选择代价、一个推进主线的事件、结尾追读悬念。',
          ctx.latestReview?.suggestions ? `本次自检建议：${ctx.latestReview.suggestions}` : '',
        ].filter(Boolean).join('\n')

    const entry = await prisma.knowledgeEntry.create({
      data: {
        projectId: ctx.project.id,
        scope: 'project',
        category: isForeshadowing ? 'FORESHADOWING_PLAN' : 'QUALITY_RULE',
        title: isForeshadowing ? '伏笔回收计划' : '章节质量修复规则',
        content,
        tags: JSON.stringify(isForeshadowing ? ['伏笔', '回收计划', '长篇管理'] : ['质量', '自检', '章节生成']),
        priority: 5,
        isActive: true,
      },
    })

    return {
      suggestionId: suggestion.id,
      actionType: suggestion.actionType,
      applied: true,
      changedOutlines: [],
      createdKnowledgeEntryId: entry.id,
      route: '/knowledge',
      message: `已新增知识库规则：“${entry.title}”。`,
      nextStep: isForeshadowing ? '继续生成后续章节时，系统会把伏笔回收节奏作为长期约束。' : '后续生成和润色会参考该质量规则。',
    }
  }
}

export const riskSuggestionService = new RiskSuggestionService()
