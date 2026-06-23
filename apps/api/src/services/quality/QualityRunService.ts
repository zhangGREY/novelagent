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
          callBudget: input.mode === 'scene' ? 14 : 10,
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
}

export const qualityRunService = new QualityRunService()
