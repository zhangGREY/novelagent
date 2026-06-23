import { projectRepository } from '../repositories/ProjectRepository'
import { CreateProjectInput, UpdateProjectInput, ProjectDto, WorkflowRecoveryDto } from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'
import { logger } from '../utils/logger'
import { temporalStateService } from './TemporalStateService'
import { liveStateCacheService } from './LiveStateCacheService'
import { workflowRecoveryService } from './WorkflowRecoveryService'

function toDto(project: any): ProjectDto {
  return {
    id: project.id,
    title: project.title ?? undefined,
    genre: project.genre,
    style: project.style,
    lengthType: project.lengthType,
    userSeedPrompt: project.userSeedPrompt ?? undefined,
    status: project.status,
    currentStage: project.currentStage,
    selectedConceptId: project.selectedConceptId ?? undefined,
    lastGeneratedChapterNo: project.lastGeneratedChapterNo ?? undefined,
    lastAcceptedChapterNo: project.lastAcceptedChapterNo ?? undefined,
    workflowMode: project.workflowMode,
    createdAt: project.createdAt instanceof Date ? project.createdAt.toISOString() : project.createdAt,
    updatedAt: project.updatedAt instanceof Date ? project.updatedAt.toISOString() : project.updatedAt,
  }
}

export class ProjectService {
  async createProject(input: CreateProjectInput): Promise<ProjectDto> {
    logger.info('Creating project', { genre: input.genre, style: input.style })
    const project = await projectRepository.create(input)
    await temporalStateService.initProjectState(project.id)
    await liveStateCacheService.init(project.id)
    return toDto(project)
  }

  async getProject(id: string): Promise<any> {
    const project = await projectRepository.findById(id)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    return project
  }

  async listProjects(): Promise<any[]> {
    return projectRepository.findMany()
  }

  async updateProject(id: string, input: UpdateProjectInput): Promise<ProjectDto> {
    const existing = await projectRepository.findById(id)
    if (!existing) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    const project = await projectRepository.update(id, input)
    return toDto(project)
  }

  async updateProjectStatus(id: string, status: string, currentStage?: string): Promise<ProjectDto> {
    const project = await projectRepository.updateStatus(id, status, currentStage)
    return toDto(project)
  }

  async recoverWorkflowState(id: string): Promise<WorkflowRecoveryDto> {
    const result = await workflowRecoveryService.recoverProject(id)
    return {
      project: toDto(result.project),
      inferredStatus: result.inferredStatus,
      reason: result.reason,
      recoverable: result.recoverable,
      chapterNo: result.chapterNo,
    }
  }
}

export const projectService = new ProjectService()
