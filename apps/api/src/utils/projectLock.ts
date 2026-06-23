import { AsyncLocalStorage } from 'node:async_hooks'
import { AppError, ErrorCode } from './errors'
import { logger } from './logger'

/** Lock TTL: 10 minutes. Longer than the slowest LLM timeout (600s). */
const LOCK_TTL = 10 * 60 * 1000

interface LockRecord {
  operation: string
  acquiredAt: number
  owner: symbol
}

interface LockContext {
  owners: Map<string, symbol>
}

export interface LockDiagnostics {
  locked: boolean
  operation?: string
  acquiredAt?: string
  elapsed?: number
  isExpired?: boolean
}

export class ProjectLockManager {
  private readonly locks = new Map<string, LockRecord>()
  private readonly context = new AsyncLocalStorage<LockContext>()

  async runExclusive<T>(
    projectId: string,
    operation: string,
    work: () => Promise<T>,
  ): Promise<T> {
    // Scan and release expired locks before checking
    this.releaseExpired()

    const currentContext = this.context.getStore()
    const currentOwner = currentContext?.owners.get(projectId)
    const existing = this.locks.get(projectId)

    if (existing && currentOwner === existing.owner) {
      // Re-entrant call in the same async chain — allowed
      return work()
    }

    if (existing) {
      throw new AppError(
        ErrorCode.PROJECT_BUSY,
        `项目正在执行操作"${existing.operation}"，请稍后重试`,
        409,
        {
          activeOperation: existing.operation,
          requestedOperation: operation,
          acquiredAt: new Date(existing.acquiredAt).toISOString(),
        },
      )
    }

    const owner = Symbol(projectId)
    this.locks.set(projectId, {
      operation,
      acquiredAt: Date.now(),
      owner,
    })

    logger.debug(`Lock acquired`, { projectId, operation })

    const owners = new Map(currentContext?.owners)
    owners.set(projectId, owner)

    try {
      return await this.context.run({ owners }, work)
    } finally {
      const active = this.locks.get(projectId)
      if (active?.owner === owner) {
        this.locks.delete(projectId)
        logger.debug(`Lock released`, { projectId, operation })
      }
    }
  }

  isLocked(projectId: string): boolean {
    return this.locks.has(projectId)
  }

  /** Get diagnostics for a project lock (for monitoring/debugging). */
  getLockDiagnostics(projectId: string): LockDiagnostics {
    const record = this.locks.get(projectId)
    if (!record) return { locked: false }
    const now = Date.now()
    return {
      locked: true,
      operation: record.operation,
      acquiredAt: new Date(record.acquiredAt).toISOString(),
      elapsed: now - record.acquiredAt,
      isExpired: (now - record.acquiredAt) > LOCK_TTL,
    }
  }

  /** Force-release a lock (for admin recovery). Returns true if a lock was released. */
  forceRelease(projectId: string): boolean {
    const record = this.locks.get(projectId)
    if (!record) return false
    this.locks.delete(projectId)
    logger.warn(`Lock force-released`, { projectId, operation: record.operation })
    return true
  }

  /** Get diagnostics for all locked projects. */
  getAllDiagnostics(): Record<string, LockDiagnostics> {
    const result: Record<string, LockDiagnostics> = {}
    for (const projectId of this.locks.keys()) {
      result[projectId] = this.getLockDiagnostics(projectId)
    }
    return result
  }

  /** Release all expired locks. */
  private releaseExpired(): void {
    const now = Date.now()
    for (const [projectId, record] of this.locks.entries()) {
      if (now - record.acquiredAt > LOCK_TTL) {
        this.locks.delete(projectId)
        logger.warn(`Lock expired and released`, {
          projectId,
          operation: record.operation,
          acquiredAt: new Date(record.acquiredAt).toISOString(),
          ttlMs: LOCK_TTL,
        })
      }
    }
  }
}

export const projectLock = new ProjectLockManager()