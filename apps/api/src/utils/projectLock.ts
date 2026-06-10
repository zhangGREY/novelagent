import { AppError, ErrorCode } from './errors'

class ProjectLockManager {
  private locks = new Map<string, { operation: string; acquiredAt: number; refCount: number }>()
  private readonly LOCK_TIMEOUT_MS = 300_000 // 5 minutes auto-expire

  acquire(projectId: string, operation: string): void {
    const existing = this.locks.get(projectId)
    if (existing) {
      if (Date.now() - existing.acquiredAt >= this.LOCK_TIMEOUT_MS) {
        // Lock expired, allow re-acquisition
        this.locks.set(projectId, { operation, acquiredAt: Date.now(), refCount: 1 })
        return
      }
      // Reentrant: same call chain (e.g., batchGenerate → generateNext) increments ref count
      existing.refCount++
      existing.operation = operation
      return
    }
    this.locks.set(projectId, { operation, acquiredAt: Date.now(), refCount: 1 })
  }

  release(projectId: string): void {
    const existing = this.locks.get(projectId)
    if (!existing) return
    existing.refCount--
    if (existing.refCount <= 0) {
      this.locks.delete(projectId)
    }
  }

  isLocked(projectId: string): boolean {
    const existing = this.locks.get(projectId)
    if (!existing) return false
    if (Date.now() - existing.acquiredAt >= this.LOCK_TIMEOUT_MS) {
      this.locks.delete(projectId)
      return false
    }
    return true
  }
}

export const projectLock = new ProjectLockManager()
