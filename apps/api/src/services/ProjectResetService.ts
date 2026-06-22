import {
  ProjectStatus,
  type ResetTargetStage,
  isResetTargetStage,
} from '@novel-agent/shared'
import { prisma } from '../lib/prisma'
import { projectRepository } from '../repositories/ProjectRepository'
import { AppError, ErrorCode } from '../utils/errors'

const RESET_RANK: Record<ResetTargetStage, number> = {
  [ProjectStatus.INIT]: 0,
  [ProjectStatus.CONCEPT_GENERATED]: 1,
  [ProjectStatus.CONCEPT_SELECTED]: 2,
  [ProjectStatus.SETTING_GENERATED]: 3,
  [ProjectStatus.CHARACTER_GENERATED]: 4,
  [ProjectStatus.OUTLINE_GENERATED]: 5,
}

export class ProjectResetService {
  async reset(projectId: string, targetStage: ResetTargetStage) {
    if (!isResetTargetStage(targetStage)) {
      throw new AppError(
        ErrorCode.VALIDATION_ERROR,
        `不支持回退到阶段: ${String(targetStage)}`,
        400,
      )
    }

    const project = await projectRepository.findById(projectId)
    if (!project) {
      throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    }

    const targetRank = RESET_RANK[targetStage]

    if (targetRank >= RESET_RANK[ProjectStatus.CONCEPT_GENERATED] && project.concepts.length === 0) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '目标阶段需要至少一个创意方案', 409)
    }
    if (targetRank >= RESET_RANK[ProjectStatus.CONCEPT_SELECTED] && !project.selectedConceptId) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '目标阶段需要已选择的创意方案', 409)
    }
    if (targetRank >= RESET_RANK[ProjectStatus.SETTING_GENERATED] && !project.worldSetting) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '目标阶段需要已生成的世界观', 409)
    }
    if (targetRank >= RESET_RANK[ProjectStatus.CHARACTER_GENERATED] && project.characters.length === 0) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '目标阶段需要已生成的人物卡', 409)
    }
    if (targetRank >= RESET_RANK[ProjectStatus.OUTLINE_GENERATED] && project.outlines.length === 0) {
      throw new AppError(ErrorCode.INVALID_PROJECT_STATE, '目标阶段需要已生成的大纲', 409)
    }

    await prisma.$transaction(async (tx) => {
      await tx.sceneStatePatch.deleteMany({ where: { projectId } })
      await tx.sceneRepair.deleteMany({ where: { projectId } })
      await tx.sceneValidation.deleteMany({ where: { projectId } })
      await tx.sceneDraft.deleteMany({ where: { projectId } })
      await tx.scenePlan.deleteMany({ where: { projectId } })
      await tx.sceneLoopRun.deleteMany({ where: { projectId } })
      await tx.chapterComposition.deleteMany({ where: { projectId } })

      await tx.stateSnapshot.deleteMany({ where: { projectId } })
      await tx.liveStateCache.deleteMany({ where: { projectId } })
      await tx.temporalState.deleteMany({ where: { projectId } })
      await tx.foreshadowingItem.deleteMany({ where: { projectId } })
      await tx.characterState.deleteMany({ where: { projectId } })
      await tx.eventLog.deleteMany({ where: { projectId } })
      await tx.storyEvent.deleteMany({ where: { projectId } })
      await tx.chapterSummary.deleteMany({ where: { projectId } })
      await tx.chapterVersion.deleteMany({ where: { projectId } })
      await tx.chapterReview.deleteMany({ where: { projectId } })
      await tx.novelChapter.deleteMany({ where: { projectId } })
      await tx.experienceEvaluation.deleteMany({ where: { projectId } })
      await tx.tensionCurvePoint.deleteMany({ where: { projectId } })

      if (targetRank < RESET_RANK[ProjectStatus.OUTLINE_GENERATED]) {
        await tx.novelOutline.deleteMany({ where: { projectId } })
      }
      if (targetRank < RESET_RANK[ProjectStatus.CHARACTER_GENERATED]) {
        await tx.characterCard.deleteMany({ where: { projectId } })
      }
      if (targetRank < RESET_RANK[ProjectStatus.SETTING_GENERATED]) {
        await tx.worldSetting.deleteMany({ where: { projectId } })
      }
      if (targetRank < RESET_RANK[ProjectStatus.CONCEPT_GENERATED]) {
        await tx.novelConcept.deleteMany({ where: { projectId } })
      }

      await tx.novelProject.update({
        where: { id: projectId },
        data: {
          status: targetStage,
          currentStage: targetStage,
          selectedConceptId:
            targetRank < RESET_RANK[ProjectStatus.CONCEPT_SELECTED]
              ? null
              : project.selectedConceptId,
          lastGeneratedChapterNo: null,
          lastAcceptedChapterNo: null,
        },
      })
    })

    return projectRepository.findById(projectId)
  }
}

export const projectResetService = new ProjectResetService()
