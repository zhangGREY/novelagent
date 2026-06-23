import { afterAll, describe, expect, it } from 'vitest'
import {
  QUALITY_GATE_THRESHOLDS,
  QUALITY_MODEL_ROLES,
  QualityRunStatus,
  QualityStepType,
  evaluateQualityGate,
} from '@novel-agent/shared'
import { prisma } from '../src/lib/prisma'

const TEST_PREFIX = '__TEST__质量流水线__'

afterAll(async () => {
  await prisma.novelProject.deleteMany({
    where: { title: { startsWith: TEST_PREFIX } },
  })
  await prisma.$disconnect()
})

describe('Quality pipeline contracts', () => {
  it('exposes the canonical quality roles, steps, statuses, and strict thresholds', () => {
    expect(QUALITY_MODEL_ROLES).toEqual([
      'planner',
      'writer',
      'consistencyReviewer',
      'narrativeReviewer',
      'styleReviewer',
      'editor',
      'finalReviewer',
      'memoryExtractor',
    ])
    expect(QualityRunStatus.QUEUED).toBe('QUEUED')
    expect(QualityStepType.FINAL_REVIEW).toBe('FINAL_REVIEW')
    expect(QUALITY_GATE_THRESHOLDS).toEqual({
      overall: 82,
      consistency: 88,
      narrative: 80,
      style: 78,
    })
  })

  it('blocks high-risk conflicts and applies the strict score thresholds', () => {
    expect(evaluateQualityGate({
      overallScore: 90,
      consistencyScore: 92,
      narrativeScore: 84,
      styleScore: 82,
      openHighRiskIssueCount: 1,
    })).toEqual({
      passed: false,
      reasons: ['存在 1 个未解决的高风险一致性问题'],
    })

    expect(evaluateQualityGate({
      overallScore: 84,
      consistencyScore: 90,
      narrativeScore: 81,
      styleScore: 79,
      openHighRiskIssueCount: 0,
    })).toEqual({ passed: true, reasons: [] })
  })

  it('persists a quality run with related steps, issues, decisions, and canon facts', async () => {
    const project = await prisma.novelProject.create({
      data: {
        title: TEST_PREFIX + 'schema',
        genre: '玄幻',
        style: '热血',
        lengthType: '长篇',
      },
    })

    const run = await prisma.qualityRun.create({
      data: {
        projectId: project.id,
        chapterNo: 1,
        mode: 'chapter',
        status: QualityRunStatus.QUEUED,
        currentStep: QualityStepType.BRIEF,
        activeKey: project.id,
        callBudget: 10,
        steps: {
          create: {
            projectId: project.id,
            chapterNo: 1,
            stepType: QualityStepType.BRIEF,
            role: 'planner',
            idempotencyKey: project.id + ':1:BRIEF:1',
          },
        },
        issues: {
          create: {
            projectId: project.id,
            chapterNo: 1,
            dimension: 'CONSISTENCY',
            severity: 'HIGH',
            code: 'CHARACTER_LOCATION_CONFLICT',
            message: '人物在同一时间出现在两个地点',
            evidence: '林焱仍在丹宗',
          },
        },
        decisions: {
          create: {
            projectId: project.id,
            chapterNo: 1,
            action: 'OVERRIDE_ACCEPT',
            overrideReason: '作者明确安排了瞬移能力',
          },
        },
      },
      include: { steps: true, issues: true, decisions: true },
    })

    await prisma.storyCanonFact.create({
      data: {
        projectId: project.id,
        subject: '林焱',
        predicate: 'location',
        value: '丹宗',
        category: 'LOCATION',
        sourceType: 'PLANNING',
        sourceId: project.id,
        validFromChapter: 1,
      },
    })

    expect(run.steps).toHaveLength(1)
    expect(run.issues).toHaveLength(1)
    expect(run.decisions).toHaveLength(1)
    expect(await prisma.storyCanonFact.count({ where: { projectId: project.id } })).toBe(1)
  })
})
