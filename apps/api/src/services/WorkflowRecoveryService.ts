import { prisma } from '../lib/prisma'
import { projectRepository } from '../repositories/ProjectRepository'
import { AppError, ErrorCode } from '../utils/errors'

export interface WorkflowRecoveryResult {
  project: any
  inferredStatus: string
  reason: string
  recoverable: boolean
  chapterNo?: number
}

export class WorkflowRecoveryService {
  async inferProjectStatus(projectId: string): Promise<WorkflowRecoveryResult> {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: {
        chapters: { orderBy: { chapterNo: 'desc' }, take: 1 },
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: true,
      },
    })
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)

    const latestChapter = project.chapters[0]
    if (latestChapter) {
      const memoryCount = await prisma.chapterSummary.count({
        where: { projectId, chapterNo: latestChapter.chapterNo },
      })
      if (latestChapter.status === 'FINAL' || latestChapter.finalContent) {
        return {
          project,
          inferredStatus: memoryCount > 0 ? 'READY_FOR_NEXT_CHAPTER' : 'CHAPTER_POST_PROCESSING_FAILED',
          reason: memoryCount > 0
            ? `第 ${latestChapter.chapterNo} 章已接受且记忆已写入，可继续下一章。`
            : `第 ${latestChapter.chapterNo} 章已接受，但记忆写入不完整，需要重试后处理。`,
          recoverable: true,
          chapterNo: latestChapter.chapterNo,
        }
      }
      if (latestChapter.polishedContent || latestChapter.status === 'CHAPTER_POLISHED') {
        return {
          project,
          inferredStatus: 'CHAPTER_POLISHED',
          reason: `第 ${latestChapter.chapterNo} 章已有润色版，可恢复到待接受。`,
          recoverable: true,
          chapterNo: latestChapter.chapterNo,
        }
      }
      const review = await prisma.chapterReview.findFirst({
        where: { projectId, chapterId: latestChapter.id },
        orderBy: { createdAt: 'desc' },
      })
      if (review || latestChapter.status === 'CHAPTER_REVIEWED') {
        return {
          project,
          inferredStatus: 'CHAPTER_REVIEWED',
          reason: `第 ${latestChapter.chapterNo} 章已有自检结果，可恢复到待润色。`,
          recoverable: true,
          chapterNo: latestChapter.chapterNo,
        }
      }
      if (latestChapter.content || latestChapter.status === 'CHAPTER_GENERATED') {
        return {
          project,
          inferredStatus: 'CHAPTER_GENERATED',
          reason: `第 ${latestChapter.chapterNo} 章正文已生成，可恢复到待自检。`,
          recoverable: true,
          chapterNo: latestChapter.chapterNo,
        }
      }
    }

    if (project.outlines.length > 0) {
      return {
        project,
        inferredStatus: 'OUTLINE_GENERATED',
        reason: '大纲已生成，可恢复到生成章节前。',
        recoverable: true,
      }
    }
    if (project.characters.length > 0) {
      return {
        project,
        inferredStatus: 'CHARACTER_GENERATED',
        reason: '人物已生成，可恢复到生成大纲前。',
        recoverable: true,
      }
    }
    if (project.worldSetting) {
      return {
        project,
        inferredStatus: 'SETTING_GENERATED',
        reason: '世界观已生成，可恢复到生成人物前。',
        recoverable: true,
      }
    }
    if (project.selectedConceptId) {
      return {
        project,
        inferredStatus: 'CONCEPT_SELECTED',
        reason: '创意已选择，可恢复到生成世界观前。',
        recoverable: true,
      }
    }
    if (project.concepts.length > 0) {
      return {
        project,
        inferredStatus: 'CONCEPT_GENERATED',
        reason: '已有创意方案，可恢复到选择创意前。',
        recoverable: true,
      }
    }
    return {
      project,
      inferredStatus: 'FAILED',
      reason: '没有可恢复的生成产物，请重新生成创意方案。',
      recoverable: false,
    }
  }

  async recoverProject(projectId: string): Promise<WorkflowRecoveryResult> {
    const result = await this.inferProjectStatus(projectId)
    if (!result.recoverable || result.inferredStatus === 'FAILED') return result

    const data: any = {
      status: result.inferredStatus,
      currentStage: result.inferredStatus,
    }
    if (result.chapterNo && ['CHAPTER_GENERATED', 'CHAPTER_REVIEWED', 'CHAPTER_POLISHED'].includes(result.inferredStatus)) {
      data.lastGeneratedChapterNo = result.chapterNo
    }
    if (result.chapterNo && result.inferredStatus === 'READY_FOR_NEXT_CHAPTER') {
      data.lastAcceptedChapterNo = result.chapterNo
    }

    const project = await projectRepository.update(projectId, data)
    return { ...result, project }
  }
}

export const workflowRecoveryService = new WorkflowRecoveryService()
