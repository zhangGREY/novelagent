import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { AppError, ErrorCode, createErrorResponse } from './errors'
import { logger } from './logger'

export function handleHttpError(
  error: FastifyError | AppError,
  _request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof AppError) {
    logger.warn('AppError: ' + error.code + ' - ' + error.message)
    return reply.status(error.statusCode).send(createErrorResponse(error))
  }

  if (error.validation || error.statusCode === 400) {
    const validationError = new AppError(
      ErrorCode.VALIDATION_ERROR,
      error.message,
      400,
    )
    logger.warn('ValidationError: ' + error.message)
    return reply.status(400).send(createErrorResponse(validationError))
  }

  logger.error('Unexpected error: ' + error.message)
  return reply.status(500).send(createErrorResponse(error))
}
