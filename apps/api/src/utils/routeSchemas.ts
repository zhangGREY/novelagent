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

import { AppError, ErrorCode } from './errors'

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

/** Body schema for POST /projects/:id/chapters/generate */
export const generateChapterBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    chapterNo: { type: 'integer', minimum: 1 },
    mode: { type: 'string', enum: ['chapter', 'scene'] },
  },
} as const

/** Body schema for POST /projects/:id/reset-to-stage */
export const resetToStageBody = {
  type: 'object',
  required: ['targetStage'],
  additionalProperties: false,
  properties: {
    targetStage: { type: 'string' },
  },
} as const

/** Body schema for POST /projects (create) */
export const createProjectBody = {
  type: 'object',
  required: ['title', 'genre', 'style', 'lengthType'],
  additionalProperties: false,
  properties: {
    title: { type: 'string', minLength: 1 },
    genre: { type: 'string', minLength: 1 },
    style: { type: 'string', minLength: 1 },
    lengthType: { type: 'string' },
    seed: { type: 'string' },
    preferences: { type: 'object' },
  },
} as const

/** Body schema for PATCH /projects/:id (update) */
export const updateProjectBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    genre: { type: 'string' },
    style: { type: 'string' },
    lengthType: { type: 'string' },
    seed: { type: 'string' },
    status: { type: 'string' },
    preferences: { type: 'object' },
  },
} as const

/**
 * Body schema for POST /projects/:id/chapters/:chapterNo/quality-runs
 */
export const qualityRunBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    mode: { type: 'string', enum: ['chapter', 'scene'] },
  },
} as const

/**
 * Body schema for POST /projects/:id/quality-runs/:runId/decision
 */
export const qualityDecisionBody = {
  type: 'object',
  required: ['action'],
  additionalProperties: false,
  properties: {
    action: { type: 'string' },
    overrideReason: { type: 'string' },
  },
} as const

/**
 * Body schema for POST /projects/:id/characters/add
 */
export const addCharacterBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    character: { type: 'object' },
    aiGenerate: { type: 'boolean' },
    requirement: { type: 'string' },
  },
} as const

/**
 * Body schema for PATCH /projects/:id/characters/:characterId
 */
export const updateCharacterBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    role: { type: 'string' },
    gender: { type: 'string' },
    age: { type: 'string' },
    personality: { type: 'string' },
    appearance: { type: 'string' },
    background: { type: 'string' },
    motivation: { type: 'string' },
    ability: { type: 'string' },
    growthArc: { type: 'string' },
    relationship: { type: 'object' },
    arcMilestones: { type: 'object' },
    signatureLines: { type: 'object' },
  },
} as const

/**
 * Body schema for POST /projects/:id/constraints
 */
export const createConstraintBody = {
  type: 'object',
  required: ['constraintType', 'content'],
  additionalProperties: false,
  properties: {
    constraintType: { type: 'string', minLength: 1 },
    content: { type: 'string', minLength: 1 },
    source: { type: 'string' },
  },
} as const

/**
 * Body schema for PATCH /projects/:id/constraints/:constraintId
 */
export const updateConstraintBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    content: { type: 'string' },
    isActive: { type: 'boolean' },
  },
} as const

/**
 * Body schema for POST /projects/:id/outlines/extend
 */
export const extendOutlineBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    startChapterNo: { type: 'integer', minimum: 1 },
    count: { type: 'integer', minimum: 1 },
  },
} as const

/**
 * Body schema for POST /projects/:id/snapshots
 */
export const createSnapshotBody = {
  type: 'object',
  required: ['chapterNo'],
  additionalProperties: false,
  properties: {
    chapterNo: { type: 'integer', minimum: 1 },
    snapshotType: { type: 'string' },
    title: { type: 'string' },
  },
} as const

/**
 * Body schema for POST /projects/:id/chapters/:chapterNo/scenes/plan
 */
export const planSceneBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    forceRegenerate: { type: 'boolean' },
  },
} as const

/**
 * Body schema for POST /projects/:id/chapters/:chapterNo/scenes/generate-loop
 */
export const generateLoopBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    forceReplan: { type: 'boolean' },
    maxRepairRounds: { type: 'integer', minimum: 0 },
    autoCompose: { type: 'boolean' },
  },
} as const

/**
 * Helper: parse a route param that the schema already validated as integer.
 * Returns the parsed number or throws AppError on NaN (belt-and-suspenders).
 */
export function parseIntParam(value: string | undefined, name: string): number {
  const n = parseInt(value ?? '', 10)
  if (Number.isNaN(n)) {
    throw new AppError(
      ErrorCode.VALIDATION_ERROR,
      `Invalid ${name}: expected positive integer, got "${value}"`,
      400,
    )
  }
  return n
}