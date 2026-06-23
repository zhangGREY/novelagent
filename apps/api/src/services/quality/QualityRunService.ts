import { Prisma } from '@prisma/client'
import { QualityRunStatus, QualityStepType } from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { AppError, ErrorCode } from '../../utils/errors'

const ACTIVE_STATUSES = [
  QualityRunStatus.QUEUED,
  QualityRunStatus.RUNNING,
  QualityRunStatus.WAITING_AUTHOR,
]

export class QualityRunService {
  async createOrGetActive(input: {
    projectId: string
    chapterNo: number
    mode: 'chapter' | 'scene'
  }) {
    const existing = await prisma.qualityRun.findFirst({
      where: {
        projectId: input.projectId,
        activeKey: input.projectId,
        status: { in: ACTIVE_STATUSES },
      },
      include: { steps: true, issues: true, decisions: true },
    })
    if (existing) return existing

    const project = await prisma.novelProject.findUnique({
      where: { id: input.projectId },
    })
    if (!project) {
      throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    }

    try {
      return await prisma.qualityRun.create({
        data: {
          projectId: input.projectId,
          chapterNo: input.chapterNo,
          mode: input.mode,
          status: QualityRunStatus.QUEUED,
          currentStep: QualityStepType.BRIEF,
          activeKey: input.projectId,
          callBudget: input.mode === 'scene' ? 30 : 10,
        },
        include: { steps: true, issues: true, decisions: true },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await prisma.qualityRun.findFirst({
          where: { activeKey: input.projectId },
          include: { steps: true, issues: true, decisions: true },
        })
        if (raced) return raced
      }
      throw error
    }
  }

  async requestCancel(runId: string) {
    const run = await prisma.qualityRun.findUnique({ where: { id: runId } })
    if (!run) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
    if (run.status === QualityRunStatus.WAITING_AUTHOR) {
      const [, cancelled] = await prisma.$transaction([
        prisma.novelProject.update({
          where: { id: run.projectId },
          data: {
            status: 'READY_FOR_NEXT_CHAPTER',
            currentStage: 'READY_FOR_NEXT_CHAPTER',
          },
        }),
        prisma.qualityRun.update({
          where: { id: runId },
          data: {
            cancelRequested: true,
            status: QualityRunStatus.CANCELLED,
            activeKey: null,
            completedAt: new Date(),
          },
        }),
      ])
      return cancelled
    }
    if (![QualityRunStatus.QUEUED, QualityRunStatus.RUNNING].includes(run.status as QualityRunStatus)) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '当前质量运行不能取消', 409)
    }
    return prisma.qualityRun.update({
      where: { id: runId },
      data: { cancelRequested: true },
    })
  }

  get(runId: string) {
    return prisma.qualityRun.findUnique({
      where: { id: runId },
      include: {
        steps: { orderBy: [{ createdAt: 'asc' }] },
        issues: { orderBy: [{ createdAt: 'asc' }] },
        decisions: { orderBy: [{ createdAt: 'asc' }] },
      },
    })
  }

  async retry(runId: string) {
    const run = await prisma.qualityRun.findUnique({ where: { id: runId } })
    if (!run) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
    if (run.status !== QualityRunStatus.FAILED) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '只有失败的质量运行可以重试', 409)
    }
    const active = await prisma.qualityRun.findFirst({
      where: {
        projectId: run.projectId,
        activeKey: run.projectId,
        id: { not: run.id },
      },
    })
    if (active) {
      throw new AppError(ErrorCode.PROJECT_BUSY, '项目已有活跃质量运行', 409)
    }
    return prisma.qualityRun.update({
      where: { id: run.id },
      data: {
        status: QualityRunStatus.QUEUED,
        activeKey: run.projectId,
        cancelRequested: false,
        errorMessage: null,
        completedAt: null,
        heartbeatAt: null,
      },
    })
  }
}

export const qualityRunService = new QualityRunService()
