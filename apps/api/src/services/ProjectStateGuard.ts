import { AppError, ErrorCode } from '../utils/errors'

export class ProjectStateGuard {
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
}
