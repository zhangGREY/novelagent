import {
  ProjectStatus,
  STATE_TRANSITIONS as SHARED_STATE_TRANSITIONS,
  getAllowedActions as sharedGetAllowedActions,
} from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'

/**
 * Status-to-next-statuses transition map, derived from the shared STATE_TRANSITIONS.
 * Key = current status, Value = array of allowed next statuses.
 */
const STATUS_TO_NEXT: Record<string, string[]> = {
  [ProjectStatus.INIT]:                          [ProjectStatus.CONCEPT_GENERATING, ProjectStatus.FAILED],
  [ProjectStatus.CONCEPT_GENERATING]:            [ProjectStatus.CONCEPT_GENERATED, ProjectStatus.FAILED, ProjectStatus.CONCEPT_GENERATING],
  [ProjectStatus.CONCEPT_GENERATED]:             [ProjectStatus.CONCEPT_SELECTED, ProjectStatus.FAILED],
  [ProjectStatus.CONCEPT_SELECTED]:              [ProjectStatus.SETTING_GENERATING, ProjectStatus.FAILED],
  [ProjectStatus.SETTING_GENERATING]:            [ProjectStatus.SETTING_GENERATED, ProjectStatus.FAILED, ProjectStatus.SETTING_GENERATING],
  [ProjectStatus.SETTING_GENERATED]:             [ProjectStatus.CHARACTER_GENERATING, ProjectStatus.FAILED],
  [ProjectStatus.CHARACTER_GENERATING]:          [ProjectStatus.CHARACTER_GENERATED, ProjectStatus.FAILED, ProjectStatus.CHARACTER_GENERATING],
  [ProjectStatus.CHARACTER_GENERATED]:           [ProjectStatus.OUTLINE_GENERATING, ProjectStatus.FAILED],
  [ProjectStatus.OUTLINE_GENERATING]:            [ProjectStatus.OUTLINE_GENERATED, ProjectStatus.FAILED, ProjectStatus.OUTLINE_GENERATING],
  [ProjectStatus.OUTLINE_GENERATED]:             [ProjectStatus.CHAPTER_GENERATING, ProjectStatus.FAILED],
  [ProjectStatus.CHAPTER_GENERATING]:            [ProjectStatus.CHAPTER_GENERATED, ProjectStatus.FAILED, ProjectStatus.CHAPTER_GENERATING],
  [ProjectStatus.CHAPTER_GENERATED]:             [ProjectStatus.CHAPTER_REVIEWING, ProjectStatus.FAILED],
  [ProjectStatus.CHAPTER_REVIEWING]:             [ProjectStatus.CHAPTER_REVIEWED, ProjectStatus.FAILED, ProjectStatus.CHAPTER_REVIEWING], // self-loop = idempotent retry
  [ProjectStatus.CHAPTER_REVIEWED]:              [ProjectStatus.CHAPTER_POLISHING, ProjectStatus.CHAPTER_REVIEWING, ProjectStatus.FAILED], // CHAPTER_REVIEWING = re-review
  [ProjectStatus.CHAPTER_POLISHING]:             [ProjectStatus.CHAPTER_POLISHED, ProjectStatus.FAILED, ProjectStatus.CHAPTER_POLISHING], // self-loop = idempotent retry
  [ProjectStatus.CHAPTER_POLISHED]:              [ProjectStatus.CHAPTER_POST_PROCESSING],
  [ProjectStatus.CHAPTER_POST_PROCESSING]:       [ProjectStatus.CHAPTER_POST_PROCESSED, ProjectStatus.CHAPTER_POST_PROCESSING_FAILED],
  [ProjectStatus.CHAPTER_POST_PROCESSED]:        [ProjectStatus.READY_FOR_NEXT_CHAPTER],
  [ProjectStatus.CHAPTER_POST_PROCESSING_FAILED]:[ProjectStatus.CHAPTER_POST_PROCESSING], // retry allowed
  [ProjectStatus.BATCH_GENERATING]:              [ProjectStatus.READY_FOR_NEXT_CHAPTER, ProjectStatus.FAILED],
  [ProjectStatus.READY_FOR_NEXT_CHAPTER]:        [ProjectStatus.CHAPTER_GENERATING, ProjectStatus.BATCH_GENERATING, ProjectStatus.FAILED],
  [ProjectStatus.FAILED]:                        [ProjectStatus.INIT, ProjectStatus.CONCEPT_GENERATING], // retry from failed
}

export class ProjectStateGuard {
  /**
   * Legacy method — kept for backward compatibility.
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

  /**
   * Validate that transitioning from `fromStatus` to `toStatus` is allowed.
   * Throws INVALID_PROJECT_STATE (409) if the transition is not in the state machine.
   */
  static assertTransition(fromStatus: string, toStatus: string, action: string): void {
    const allowed = STATUS_TO_NEXT[fromStatus]
    if (!allowed) {
      throw new AppError(
        ErrorCode.INVALID_PROJECT_STATE,
        `未知的项目状态: ${fromStatus}`,
        409,
      )
    }
    if (!allowed.includes(toStatus)) {
      throw new AppError(
        ErrorCode.INVALID_PROJECT_STATE,
        `操作"${action}"不允许从[${fromStatus}]转移到[${toStatus}], 允许的目标状态为[${allowed.join('/')}]`,
        409,
      )
    }
  }

  /**
   * Get all statuses that can be reached from the current status.
   * Useful for frontend to determine available actions.
   */
  static getAllowedTransitions(currentStatus: string): string[] {
    return STATUS_TO_NEXT[currentStatus] || []
  }

  /**
   * Get all actions that can be performed from the current status.
   * Delegates to the shared STATE_TRANSITIONS (action → source statuses) map.
   * Returns an array of action identifiers that the frontend can use to show/hide buttons.
   */
  static getAllowedActions(currentStatus: string): string[] {
    return sharedGetAllowedActions(currentStatus)
  }
}
