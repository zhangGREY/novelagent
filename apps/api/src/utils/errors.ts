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
  POST_PROCESS_FAILED = 'POST_PROCESS_FAILED',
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