import { AsyncLocalStorage } from 'node:async_hooks'
import { AppError, ErrorCode } from './errors'

interface LockRecord {
  operation: string
  acquiredAt: number
  owner: symbol
}

interface LockContext {
  owners: Map<string, symbol>
}

export class ProjectLockManager {
  private readonly locks = new Map<string, LockRecord>()
  private readonly context = new AsyncLocalStorage<LockContext>()

  async runExclusive<T>(
    projectId: string,
    operation: string,
    work: () => Promise<T>,
  ): Promise<T> {
    const currentContext = this.context.getStore()
    const currentOwner = currentContext?.owners.get(projectId)
    const existing = this.locks.get(projectId)

    if (existing && currentOwner === existing.owner) {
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

    const owners = new Map(currentContext?.owners)
    owners.set(projectId, owner)

    try {
      return await this.context.run({ owners }, work)
    } finally {
      const active = this.locks.get(projectId)
      if (active?.owner === owner) {
        this.locks.delete(projectId)
      }
    }
  }

  isLocked(projectId: string): boolean {
    return this.locks.has(projectId)
  }
}

export const projectLock = new ProjectLockManager()
