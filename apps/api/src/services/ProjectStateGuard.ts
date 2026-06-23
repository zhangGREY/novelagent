import {
  ProjectStatus,
  getAllowedActions as sharedGetAllowedActions,
  getAllowedTransitions as sharedGetAllowedTransitions,
  isProjectStatus,
} from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'

export class ProjectStateGuard {
  /**
   * Legacy method kept for backward compatibility.
   * Prefer assertTransition() for new code.
   */
  static assertProjectInStatus(
    project: { status: string },
    allowedStatuses: string[],
    action: string,
  ): void {
    if (!allowedStatuses.includes(project.status)) {
      throw new AppError(
        ErrorCode.INVALID_PROJECT_STATE,
        `操作"${action}"需要项目状态为[${allowedStatuses.join('/')}], 当前状态为${project.status}`,
        409,
      )
    }
  }

  static assertTransition(fromStatus: string, toStatus: string, action: string): void {
    if (!isProjectStatus(fromStatus)) {
      throw new AppError(
        ErrorCode.INVALID_PROJECT_STATE,
        `未知的项目状态: ${fromStatus}`,
        409,
      )
    }

    const allowed = sharedGetAllowedTransitions(fromStatus)
    if (!isProjectStatus(toStatus) || !allowed.includes(toStatus as ProjectStatus)) {
      throw new AppError(
        ErrorCode.INVALID_PROJECT_STATE,
        `操作"${action}"不允许从[${fromStatus}]转移到[${toStatus}], 允许的目标状态为[${allowed.join('/')}]`,
        409,
      )
    }
  }

  static getAllowedTransitions(currentStatus: string): string[] {
    return sharedGetAllowedTransitions(currentStatus)
  }

  static getAllowedActions(currentStatus: string): string[] {
    return sharedGetAllowedActions(currentStatus)
  }
}
