export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  CONCEPT_NOT_FOUND = 'CONCEPT_NOT_FOUND',
  INVALID_PROJECT_STATE = 'INVALID_PROJECT_STATE',
  LLM_CALL_FAILED = 'LLM_CALL_FAILED',
  LLM_JSON_PARSE_FAILED = 'LLM_JSON_PARSE_FAILED',
  DATABASE_ERROR = 'DATABASE_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  OUTLINE_NOT_FOUND = 'OUTLINE_NOT_FOUND',
  CHAPTER_NOT_ACCEPTED = 'CHAPTER_NOT_ACCEPTED',
  INVALID_BATCH_COUNT = 'INVALID_BATCH_COUNT',
  TEMPORAL_STATE_NOT_FOUND = 'TEMPORAL_STATE_NOT_FOUND',
  SNAPSHOT_NOT_FOUND = 'SNAPSHOT_NOT_FOUND',
  CHAPTER_VERSION_NOT_FOUND = 'CHAPTER_VERSION_NOT_FOUND',
  VERSION_RESTORE_FAILED = 'VERSION_RESTORE_FAILED',
  MEMORY_PIPELINE_FAILED = 'MEMORY_PIPELINE_FAILED',
  EVENT_LOG_NOT_FOUND = 'EVENT_LOG_NOT_FOUND',
  POST_PROCESS_FAILED = 'POST_PROCESS_FAILED',
  PROJECT_BUSY = 'PROJECT_BUSY',
  QUALITY_RUN_CANCELLED = 'QUALITY_RUN_CANCELLED',
}

export class AppError extends Error {
  public readonly code: ErrorCode
  public readonly statusCode: number
  public readonly details?: Record<string, unknown>

  constructor(code: ErrorCode, message: string, statusCode: number = 400, details?: Record<string, unknown>) {
    super(message)
    this.code = code
    this.statusCode = statusCode
    this.details = details
    Object.setPrototypeOf(this, AppError.prototype)
  }
}

export function createErrorResponse(error: AppError | Error) {
  if (error instanceof AppError) {
    return {
      success: false,
      error: { code: error.code, message: error.message, details: error.details || {} },
    }
  }
  return {
    success: false,
    error: { code: ErrorCode.UNKNOWN_ERROR, message: error.message || 'Unknown error', details: {} },
  }
}
