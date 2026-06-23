import { QualityRunStatus } from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { AppError, ErrorCode } from '../../utils/errors'

const TERMINAL_STATUSES = [
  QualityRunStatus.COMPLETED,
  QualityRunStatus.FAILED,
  QualityRunStatus.CANCELLED,
]

export class QualityJobRunner {
  async claimNext() {
    for (;;) {
      const candidate = await prisma.qualityRun.findFirst({
        where: { status: QualityRunStatus.QUEUED, cancelRequested: false },
        orderBy: { createdAt: 'asc' },
      })
      if (!candidate) return null

      const now = new Date()
      const claimed = await prisma.qualityRun.updateMany({
        where: { id: candidate.id, status: QualityRunStatus.QUEUED },
        data: {
          status: QualityRunStatus.RUNNING,
          startedAt: candidate.startedAt || now,
          heartbeatAt: now,
          errorMessage: null,
        },
      })
      if (claimed.count === 1) {
        return prisma.qualityRun.findUnique({ where: { id: candidate.id } })
      }
    }
  }

  heartbeat(runId: string) {
    return prisma.qualityRun.update({
      where: { id: runId },
      data: { heartbeatAt: new Date() },
    })
  }

  async complete(runId: string, status: QualityRunStatus) {
    const terminal = TERMINAL_STATUSES.includes(status)
    return prisma.qualityRun.update({
      where: { id: runId },
      data: {
        status,
        activeKey: terminal ? null : undefined,
        completedAt: terminal ? new Date() : null,
        heartbeatAt: new Date(),
      },
    })
  }

  async fail(runId: string, error: unknown) {
    return prisma.qualityRun.update({
      where: { id: runId },
      data: {
        status: QualityRunStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : String(error),
        activeKey: null,
        completedAt: new Date(),
        heartbeatAt: new Date(),
      },
    })
  }

  async recoverStale(staleAfterMs = 60_000) {
    const cutoff = new Date(Date.now() - staleAfterMs)
    const result = await prisma.qualityRun.updateMany({
      where: {
        status: QualityRunStatus.RUNNING,
        OR: [
          { heartbeatAt: null },
          { heartbeatAt: { lt: cutoff } },
        ],
      },
      data: {
        status: QualityRunStatus.QUEUED,
        heartbeatAt: null,
        errorMessage: 'Recovered after stale worker heartbeat',
      },
    })
    return result.count
  }

  async assertCanContinue(runId: string) {
    const run = await prisma.qualityRun.findUnique({ where: { id: runId } })
    if (!run) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
    if (!run.cancelRequested) return run

    await prisma.$transaction([
      prisma.qualityRun.update({
        where: { id: runId },
        data: {
          status: QualityRunStatus.CANCELLED,
          activeKey: null,
          completedAt: new Date(),
          heartbeatAt: new Date(),
        },
      }),
      prisma.novelProject.update({
        where: { id: run.projectId },
        data: {
          status: 'READY_FOR_NEXT_CHAPTER',
          currentStage: 'READY_FOR_NEXT_CHAPTER',
        },
      }),
    ])
    throw new AppError(
      ErrorCode.QUALITY_RUN_CANCELLED,
      'Quality run cancelled at step boundary',
      409,
    )
  }
}

export const qualityJobRunner = new QualityJobRunner()
