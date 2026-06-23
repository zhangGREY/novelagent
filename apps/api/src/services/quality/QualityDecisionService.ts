import {
  QualityDecisionAction,
  QualityRunStatus,
  QualityStepType,
} from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { chapterVersionService } from '../ChapterVersionService'
import { projectLock } from '../../utils/projectLock'
import { AppError, ErrorCode } from '../../utils/errors'
import { unifiedChapterCommitService } from './UnifiedChapterCommitService'

export class QualityDecisionService {
  async decide(runId: string, input: {
    action: QualityDecisionAction
    overrideReason?: string
  }) {
    const initial = await prisma.qualityRun.findUnique({ where: { id: runId } })
    if (!initial) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
    return projectLock.runExclusive(initial.projectId, `qualityDecision:${runId}`, async () => {
      const run = await prisma.qualityRun.findUniqueOrThrow({ where: { id: runId } })
      if (run.status === QualityRunStatus.COMPLETED) return run
      if (run.status !== QualityRunStatus.WAITING_AUTHOR) {
        throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '质量运行尚未等待作者决策', 409)
      }

      if (input.action === QualityDecisionAction.REQUEST_REVISION) {
        if (run.revisionRound >= 1) {
          throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '普通章节最多允许两轮定向改写', 409)
        }
        await prisma.qualityDecision.create({
          data: {
            runId: run.id,
            projectId: run.projectId,
            chapterNo: run.chapterNo,
            action: input.action,
          },
        })
        return prisma.qualityRun.update({
          where: { id: run.id },
          data: {
            status: QualityRunStatus.QUEUED,
            currentStep: QualityStepType.REVISION,
            revisionRound: { increment: 1 },
            gateResult: null,
          },
        })
      }

      const gate = run.gateResult ? JSON.parse(run.gateResult) : null
      const override = input.action === QualityDecisionAction.OVERRIDE_ACCEPT
      if (override && !input.overrideReason?.trim()) {
        throw new AppError(ErrorCode.VALIDATION_ERROR, '强制放行必须填写理由', 400)
      }
      if (!override && !gate?.passed) {
        throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '章节未通过质量门禁', 409, {
          gate,
        })
      }

      const versionId = input.action === QualityDecisionAction.ACCEPT_ORIGINAL
        ? run.draftVersionId
        : run.revisedVersionId || run.draftVersionId
      if (!versionId) {
        throw new AppError(ErrorCode.CHAPTER_VERSION_NOT_FOUND, '没有可接受的质量版本', 404)
      }
      const version = await prisma.chapterVersion.findUnique({ where: { id: versionId } })
      const chapter = await prisma.novelChapter.findUnique({
        where: {
          projectId_chapterNo: {
            projectId: run.projectId,
            chapterNo: run.chapterNo,
          },
        },
      })
      if (!version || !chapter) {
        throw new AppError(ErrorCode.CHAPTER_VERSION_NOT_FOUND, '质量版本或章节不存在', 404)
      }
      const accepted = await chapterVersionService.createVersion({
        projectId: run.projectId,
        chapterId: chapter.id,
        chapterNo: run.chapterNo,
        versionType: 'QUALITY_ACCEPTED',
        title: version.title || chapter.title,
        content: version.content,
        changeReason: override ? `Author override: ${input.overrideReason}` : 'Author accepted quality version',
        source: 'quality_pipeline',
        operationKey: `${run.id}:accepted`,
        qualityRunId: run.id,
      })
      const decision = await prisma.qualityDecision.create({
        data: {
          runId: run.id,
          projectId: run.projectId,
          chapterNo: run.chapterNo,
          action: input.action,
          versionId: accepted.id,
          overrideReason: input.overrideReason?.trim(),
        },
      })
      await prisma.novelChapter.update({
        where: {
          projectId_chapterNo: {
            projectId: run.projectId,
            chapterNo: run.chapterNo,
          },
        },
        data: {
          title: version.title || chapter.title,
          finalContent: version.content,
          status: 'FINAL',
          wordCount: version.content.replace(/\s+/g, '').length,
        },
      })

      await unifiedChapterCommitService.commit({
        runId: run.id,
        projectId: run.projectId,
        chapterNo: run.chapterNo,
        chapterId: chapter.id,
        title: version.title || chapter.title,
        content: version.content,
        sourceId: decision.id,
      })
      await prisma.novelProject.update({
        where: { id: run.projectId },
        data: {
          status: 'READY_FOR_NEXT_CHAPTER',
          currentStage: 'READY_FOR_NEXT_CHAPTER',
          lastGeneratedChapterNo: run.chapterNo,
          lastAcceptedChapterNo: run.chapterNo,
        },
      })
      return prisma.qualityRun.update({
        where: { id: run.id },
        data: {
          status: QualityRunStatus.COMPLETED,
          currentStep: null,
          activeKey: null,
          acceptedVersionId: accepted.id,
          completedAt: new Date(),
          heartbeatAt: new Date(),
        },
      })
    })
  }
}

export const qualityDecisionService = new QualityDecisionService()
