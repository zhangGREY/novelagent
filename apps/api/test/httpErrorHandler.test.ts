import { describe, expect, it, vi } from 'vitest'
import { handleHttpError } from '../src/utils/httpErrorHandler'

describe('handleHttpError', () => {
  it('returns Fastify schema validation failures as VALIDATION_ERROR 400 responses', () => {
    const reply = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn(),
    }
    const error = Object.assign(new Error('body/targetStage must be equal to one of the allowed values'), {
      statusCode: 400,
      validation: [{ keyword: 'enum', instancePath: '/targetStage' }],
    })

    handleHttpError(error, {} as any, reply as any)

    expect(reply.status).toHaveBeenCalledWith(400)
    expect(reply.send).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'body/targetStage must be equal to one of the allowed values',
        details: {},
      },
    })
  })

  it('preserves Fastify body parser failures as 400 responses', () => {
    const reply = {
      status: vi.fn().mockReturnThis(),
      send: vi.fn(),
    }
    const error = Object.assign(
      new Error("Body cannot be empty when content-type is set to 'application/json'"),
      { statusCode: 400 },
    )

    handleHttpError(error, {} as any, reply as any)

    expect(reply.status).toHaveBeenCalledWith(400)
    expect(reply.send).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: "Body cannot be empty when content-type is set to 'application/json'",
        details: {},
      },
    })
  })
})
