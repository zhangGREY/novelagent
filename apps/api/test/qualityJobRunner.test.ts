import { afterAll, describe, expect, it } from 'vitest'
import { QualityRunStatus, QualityStepType } from '@novel-agent/shared'
import { prisma } from '../src/lib/prisma'
import { qualityJobRunner } from '../src/services/quality/QualityJobRunner'
import { qualityRunService } from '../src/services/quality/QualityRunService'

const TEST_PREFIX = '__TEST__质量任务__'

async function createProject(name: string) {
  return prisma.novelProject.create({
    data: {
      title: TEST_PREFIX + name,
      genre: '玄幻',
      style: '热血',
      lengthType: '长篇',
    },
  })
}

afterAll(async () => {
  await prisma.novelProject.deleteMany({
    where: { title: { startsWith: TEST_PREFIX } },
  })
})

describe('Persistent quality job runner', () => {
  it('returns the existing active run for duplicate submissions on one project', async () => {
    const project = await createProject('duplicate')

    const first = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })
    const second = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })

    expect(second.id).toBe(first.id)
    expect(await prisma.qualityRun.count({
      where: { projectId: project.id, activeKey: project.id },
    })).toBe(1)
    await qualityJobRunner.complete(first.id, QualityRunStatus.COMPLETED)
  })

  it('claims a queued run, records heartbeat, and releases the active key on completion', async () => {
    const project = await createProject('claim')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })

    const claimed = await qualityJobRunner.claimNext()
    expect(claimed?.id).toBe(run.id)
    expect(claimed?.status).toBe(QualityRunStatus.RUNNING)
    expect(claimed?.heartbeatAt).toBeTruthy()

    await qualityJobRunner.complete(run.id, QualityRunStatus.WAITING_AUTHOR)
    const stored = await prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })
    expect(stored.status).toBe(QualityRunStatus.WAITING_AUTHOR)
    expect(stored.activeKey).toBe(project.id)

    await qualityJobRunner.complete(run.id, QualityRunStatus.COMPLETED)
    const completed = await prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })
    expect(completed.activeKey).toBeNull()
    expect(completed.completedAt).toBeTruthy()
  })

  it('recovers stale running jobs without duplicating completed steps', async () => {
    const project = await createProject('recovery')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })
    await prisma.qualityRun.update({
      where: { id: run.id },
      data: {
        status: QualityRunStatus.RUNNING,
        heartbeatAt: new Date(Date.now() - 10 * 60_000),
      },
    })
    await prisma.qualityStep.create({
      data: {
        runId: run.id,
        projectId: project.id,
        chapterNo: 1,
        stepType: QualityStepType.BRIEF,
        role: 'planner',
        status: 'PASSED',
        idempotencyKey: `${run.id}:BRIEF:1`,
      },
    })

    const recovered = await qualityJobRunner.recoverStale(60_000)
    expect(recovered).toBe(1)

    const stored = await prisma.qualityRun.findUniqueOrThrow({
      where: { id: run.id },
      include: { steps: true },
    })
    expect(stored.status).toBe(QualityRunStatus.QUEUED)
    expect(stored.steps).toHaveLength(1)
    expect(stored.steps[0].status).toBe('PASSED')
  })

  it('honors cancellation only at a step boundary', async () => {
    const project = await createProject('cancel')
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })

    await qualityRunService.requestCancel(run.id)
    await expect(qualityJobRunner.assertCanContinue(run.id)).rejects.toMatchObject({
      code: 'QUALITY_RUN_CANCELLED',
    })

    const stored = await prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })
    expect(stored.status).toBe(QualityRunStatus.CANCELLED)
    expect(stored.activeKey).toBeNull()
  })
})
