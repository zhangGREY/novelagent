/**
 * Shared JSON Schema definitions for Fastify route parameter validation.
 *
 * These schemas are applied via `schema: { params: ... }` on each route.
 * Fastify validates incoming path params against these schemas *before*
 * the handler runs, returning 400 automatically on mismatch.
 *
 * For integer params (chapterNo, sceneNo) Fastify still delivers them as
 * strings in `request.params`, but the schema gate ensures only valid
 * numeric values reach the handler.  Handlers therefore keep parseInt +
 * NaN guard as belt-and-suspenders.
 */

export const projectIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
  },
  required: ['id'],
} as const

export const chapterNoParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    chapterNo: { type: 'integer', minimum: 1 },
  },
  required: ['id', 'chapterNo'],
} as const

export const conceptIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    conceptId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'conceptId'],
} as const

export const outlineIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    outlineId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'outlineId'],
} as const

export const snapshotIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    snapshotId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'snapshotId'],
} as const

export const versionIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    chapterNo: { type: 'integer', minimum: 1 },
    versionId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'chapterNo', 'versionId'],
} as const

export const eventIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    eventId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'eventId'],
} as const

export const sceneNoParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    chapterNo: { type: 'integer', minimum: 1 },
    sceneNo: { type: 'integer', minimum: 1 },
  },
  required: ['id', 'chapterNo', 'sceneNo'],
} as const

export const constraintIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    constraintId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'constraintId'],
} as const

export const suggestionIdParam = {
  type: 'object',
  properties: {
    id: { type: 'string', minLength: 1 },
    suggestionId: { type: 'string', minLength: 1 },
  },
  required: ['id', 'suggestionId'],
} as const

/**
 * Helper: parse a route param that the schema already validated as integer.
 * Returns the parsed number or throws AppError on NaN (belt-and-suspenders).
 */
export function parseIntParam(value: string | undefined, name: string): number {
  const n = parseInt(value ?? '', 10)
  if (Number.isNaN(n)) {
    throw new Error(`Invalid ${name}: expected positive integer, got "${value}"`)
  }
  return n
}
