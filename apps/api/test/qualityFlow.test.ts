import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  QualityDecisionAction,
  QualityRunStatus,
  QualityStepType,
} from '@novel-agent/shared'
import { prisma } from '../src/lib/prisma'
import { registerAllPrompts } from '../src/prompts'
import { projectService } from '../src/services/ProjectService'
import { llmClient } from '../src/services/LLMClient'
import { qualityRunService } from '../src/services/quality/QualityRunService'
import { qualityPipelineService } from '../src/services/quality/QualityPipelineService'
import { qualityDecisionService } from '../src/services/quality/QualityDecisionService'
import { AppError, ErrorCode } from '../src/utils/errors'

const TEST_PREFIX = '__TEST__质量闭环__'

async function buildPlanningProject(name: string) {
  const project = await projectService.createProject({
    title: TEST_PREFIX + name,
    genre: '玄幻',
    style: '热血',
    lengthType: '长篇',
    userSeedPrompt: '少年以丹道逆袭',
  })
  const concept = await prisma.novelConcept.create({
    data: {
      projectId: project.id,
      title: '龙魂丹帝',
      logline: '少年觉醒龙魂',
      summary: '林焱踏上丹道之路',
      sellingPoint: '丹道升级',
      protagonistName: '林焱',
      protagonistSetting: '被逐少年',
      goldenFinger: '龙魂推演丹方',
      mainConflict: '对抗丹宗',
    },
  })
  await prisma.worldSetting.create({
    data: {
      projectId: project.id,
      worldview: '玄元大陆',
      powerSystem: '炼体→凝气→筑基',
      rules: JSON.stringify(['越级突破必须付出代价']),
    },
  })
  await prisma.characterCard.create({
    data: {
      projectId: project.id,
      name: '林焱',
      role: 'protagonist',
      identity: '被逐少年',
      personality: '隐忍果决',
      goal: '查明龙魂秘密',
      ability: '龙魂推演丹方',
    },
  })
  await prisma.novelOutline.create({
    data: {
      projectId: project.id,
      chapterNo: 1,
      chapterTitle: '丹宗试炼',
      chapterGoal: '完成首次公开反击',
      mainEvent: '林焱识破丹火陷阱',
      conflict: '外门弟子设局阻止林焱通过试炼',
      foreshadowing: '异火波动指向龙城',
      hook: '真正的敌人在场外观察',
      expectedWordCount: 2500,
    },
  })
  await prisma.novelProject.update({
    where: { id: project.id },
    data: {
      selectedConceptId: concept.id,
      status: 'OUTLINE_GENERATED',
      currentStage: 'OUTLINE_GENERATED',
      lastGeneratedChapterNo: null,
      lastAcceptedChapterNo: null,
    },
  })
  return project
}

beforeAll(() => {
  registerAllPrompts()
})

afterAll(async () => {
  await prisma.novelProject.deleteMany({
    where: { title: { startsWith: TEST_PREFIX } },
  })
})

describe('Evidence-based chapter quality pipeline', () => {
  it('prefers the final structured chapter number over historical context', async () => {
    const result = await llmClient.generate({
      stage: 'continuation_chapter_v2',
      prompt: [
        '历史摘要：{"chapterNo":5,"title":"旧章"}',
        '当前大纲：{"chapterNo":7,"title":"新章"}',
        '请输出合法JSON：{"chapterNo":7,"title":"章节标题"}',
      ].join('\n'),
    })
    expect(JSON.parse(result.rawText).chapterNo).toBe(7)
  })

  it('runs seven quality calls, waits for the author, then completes with one unified extraction call', async () => {
    const project = await buildPlanningProject('happy-path')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })

    await qualityPipelineService.executeRun(run.id)

    const waiting = await prisma.qualityRun.findUniqueOrThrow({
      where: { id: run.id },
      include: { steps: { orderBy: { createdAt: 'asc' } }, issues: true },
    })
    expect(waiting.status).toBe(QualityRunStatus.WAITING_AUTHOR)
    expect(waiting.callCount).toBe(7)
    expect(waiting.steps.map((step) => step.stepType)).toEqual([
      QualityStepType.BRIEF,
      QualityStepType.DRAFT,
      QualityStepType.CONSISTENCY_REVIEW,
      QualityStepType.NARRATIVE_REVIEW,
      QualityStepType.STYLE_REVIEW,
      QualityStepType.REVISION,
      QualityStepType.FINAL_REVIEW,
    ])
    expect(JSON.parse(waiting.gateResult || '{}').passed).toBe(true)
    expect(waiting.draftVersionId).toBeTruthy()
    expect(waiting.revisedVersionId).toBeTruthy()

    await qualityDecisionService.decide(run.id, {
      action: QualityDecisionAction.ACCEPT_REVISED,
    })

    const completed = await prisma.qualityRun.findUniqueOrThrow({
      where: { id: run.id },
      include: { steps: { orderBy: { createdAt: 'asc' } }, decisions: true },
    })
    const chapter = await prisma.novelChapter.findUniqueOrThrow({
      where: { projectId_chapterNo: { projectId: project.id, chapterNo: 1 } },
    })
    expect(completed.status).toBe(QualityRunStatus.COMPLETED)
    expect(completed.callCount).toBe(8)
    expect(completed.steps.at(-1)?.stepType).toBe(QualityStepType.MEMORY_EXTRACTION)
    expect(chapter.status).toBe('FINAL')
    expect(chapter.finalContent).toContain('优化正文')
    expect(await prisma.chapterSummary.count({ where: { projectId: project.id, chapterNo: 1 } })).toBe(1)
    expect(await prisma.storyEvent.count({ where: { projectId: project.id, chapterNo: 1 } })).toBeGreaterThan(0)
    expect(await prisma.characterState.count({ where: { projectId: project.id, chapterNo: 1 } })).toBeGreaterThan(0)
    expect(await prisma.foreshadowingItem.count({ where: { projectId: project.id } })).toBeGreaterThan(0)
    expect(await prisma.storyCanonFact.count({
      where: { projectId: project.id, sourceType: 'AUTHOR_DECISION' },
    })).toBeGreaterThan(0)
  })

  it('does not duplicate completed steps when a waiting run is executed again', async () => {
    const project = await buildPlanningProject('idempotent')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })

    await qualityPipelineService.executeRun(run.id)
    const before = await prisma.qualityStep.count({ where: { runId: run.id } })
    await qualityPipelineService.executeRun(run.id)
    const after = await prisma.qualityStep.count({ where: { runId: run.id } })

    expect(before).toBe(7)
    expect(after).toBe(before)
  })

  it('restores the project to the ready state when a waiting run is cancelled', async () => {
    const project = await buildPlanningProject('cancel-waiting')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })

    await qualityPipelineService.executeRun(run.id)
    await qualityRunService.requestCancel(run.id)

    const [cancelled, updatedProject] = await Promise.all([
      prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } }),
      prisma.novelProject.findUniqueOrThrow({ where: { id: project.id } }),
    ])
    expect(cancelled.status).toBe(QualityRunStatus.CANCELLED)
    expect(cancelled.activeKey).toBeNull()
    expect(updatedProject.status).toBe('READY_FOR_NEXT_CHAPTER')
    expect(updatedProject.currentStage).toBe('READY_FOR_NEXT_CHAPTER')
  })

  it('requires an explicit reason to override a failed high-risk gate', async () => {
    const project = await buildPlanningProject('override')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })
    await qualityPipelineService.executeRun(run.id)
    await prisma.qualityIssue.create({
      data: {
        runId: run.id,
        projectId: project.id,
        chapterNo: 1,
        dimension: 'CONSISTENCY',
        severity: 'HIGH',
        code: 'ABILITY_CONFLICT',
        message: '主角突然获得瞬移能力',
        evidence: '林焱瞬间出现在魔域',
        status: 'OPEN',
      },
    })
    await prisma.qualityRun.update({
      where: { id: run.id },
      data: {
        gateResult: JSON.stringify({
          passed: false,
          overallScore: 86,
          consistencyScore: 70,
          narrativeScore: 84,
          styleScore: 82,
          openHighRiskIssueCount: 1,
          reasons: ['存在 1 个未解决的高风险一致性问题'],
        }),
      },
    })

    await expect(qualityDecisionService.decide(run.id, {
      action: QualityDecisionAction.ACCEPT_REVISED,
    })).rejects.toMatchObject<AppError>({
      code: ErrorCode.INVALID_PROJECT_STATE,
      statusCode: 409,
    })
    await expect(qualityDecisionService.decide(run.id, {
      action: QualityDecisionAction.OVERRIDE_ACCEPT,
    })).rejects.toMatchObject<AppError>({
      code: ErrorCode.VALIDATION_ERROR,
      statusCode: 400,
    })

    await qualityDecisionService.decide(run.id, {
      action: QualityDecisionAction.OVERRIDE_ACCEPT,
      overrideReason: '作者确认本章启用了尚未公开的传送符',
    })

    const decision = await prisma.qualityDecision.findFirstOrThrow({
      where: { runId: run.id },
    })
    expect(decision.overrideReason).toContain('传送符')
    expect((await prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })).status)
      .toBe(QualityRunStatus.COMPLETED)
  })

  it('runs one additional revision and final review when the author requests a second pass', async () => {
    const project = await buildPlanningProject('second-revision')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })
    await qualityPipelineService.executeRun(run.id)
    await qualityDecisionService.decide(run.id, {
      action: QualityDecisionAction.REQUEST_REVISION,
    })
    await qualityPipelineService.executeRun(run.id)

    const updated = await prisma.qualityRun.findUniqueOrThrow({
      where: { id: run.id },
      include: { steps: true },
    })
    expect(updated.status).toBe(QualityRunStatus.WAITING_AUTHOR)
    expect(updated.revisionRound).toBe(1)
    expect(updated.callCount).toBe(9)
    expect(updated.steps.filter((step) => step.stepType === QualityStepType.REVISION))
      .toHaveLength(2)
    expect(updated.steps.filter((step) => step.stepType === QualityStepType.FINAL_REVIEW))
      .toHaveLength(2)
  })

  it('reuses the V3 scene generator and finishes within the fourteen-call scene budget', async () => {
    const project = await buildPlanningProject('scene-mode')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'scene',
    })
    await qualityPipelineService.executeRun(run.id)

    const waiting = await prisma.qualityRun.findUniqueOrThrow({
      where: { id: run.id },
      include: { steps: true },
    })
    expect(waiting.status).toBe(QualityRunStatus.WAITING_AUTHOR)
    expect(waiting.callCount).toBe(13)
    expect(waiting.callBudget).toBe(14)
    expect(waiting.steps.some((step) => step.stepType === QualityStepType.SCENE_PLAN)).toBe(true)
    expect(waiting.steps.filter((step) => step.stepType === QualityStepType.SCENE_WRITE)).toHaveLength(3)
    expect(waiting.steps.filter((step) => step.stepType === QualityStepType.SCENE_VALIDATE)).toHaveLength(3)
    expect(waiting.steps.some((step) => step.stepType === QualityStepType.SCENE_COMPOSE)).toBe(true)

    await qualityDecisionService.decide(run.id, {
      action: QualityDecisionAction.ACCEPT_REVISED,
    })
    expect((await prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })).callCount).toBe(14)
  })
})
