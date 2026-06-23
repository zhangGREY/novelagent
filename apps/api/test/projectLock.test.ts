import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { ProjectLockManager } from '../src/utils/projectLock'
import { AppError, ErrorCode } from '../src/utils/errors'

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('ProjectLockManager', () => {
  let lock: ProjectLockManager

  beforeEach(() => {
    lock = new ProjectLockManager()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('rejects a separate concurrent operation for the same project', async () => {
    const entered = deferred()
    const release = deferred()

    const first = lock.runExclusive('project-1', 'generateChapter', async () => {
      entered.resolve()
      await release.promise
      return 'first'
    })

    await entered.promise

    const rejection = lock.runExclusive('project-1', 'resetToStage', async () => 'second')
    await expect(rejection).rejects.toMatchObject({
      code: ErrorCode.PROJECT_BUSY,
      statusCode: 409,
      details: { activeOperation: 'generateChapter' },
    })

    // Verify the error is a proper AppError instance with full details
    try {
      await rejection
    } catch (e) {
      expect(e).toBeInstanceOf(AppError)
      if (e instanceof AppError) {
        expect(e.details?.requestedOperation).toBe('resetToStage')
        expect(e.details?.acquiredAt).toBeDefined()
        expect(typeof e.details?.acquiredAt).toBe('string')
      }
    }

    release.resolve()
    await expect(first).resolves.toBe('first')
  })

  it('allows nested operations in the same async call chain', async () => {
    const calls: string[] = []

    const result = await lock.runExclusive('project-1', 'generateNextChapter', async () => {
      calls.push('outer')
      return lock.runExclusive('project-1', 'reviewChapter', async () => {
        calls.push('inner')
        return 'done'
      })
    })

    expect(result).toBe('done')
    expect(calls).toEqual(['outer', 'inner'])
    expect(lock.isLocked('project-1')).toBe(false)
  })

  it('releases the project after an exception', async () => {
    await expect(
      lock.runExclusive('project-1', 'generateChapter', async () => {
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')

    await expect(
      lock.runExclusive('project-1', 'resetToStage', async () => 'recovered'),
    ).resolves.toBe('recovered')
  })

  it('allows different projects to run concurrently', async () => {
    const release = deferred()

    const first = lock.runExclusive('project-1', 'generateChapter', async () => {
      await release.promise
      return 'first'
    })

    await expect(
      lock.runExclusive('project-2', 'generateChapter', async () => 'second'),
    ).resolves.toBe('second')

    release.resolve()
    await expect(first).resolves.toBe('first')
  })

  it('allows sequential acquire-release-reacquire on the same project', async () => {
    const r1 = await lock.runExclusive('project-1', 'op1', async () => 'first')
    expect(r1).toBe('first')
    expect(lock.isLocked('project-1')).toBe(false)

    const r2 = await lock.runExclusive('project-1', 'op2', async () => 'second')
    expect(r2).toBe('second')
    expect(lock.isLocked('project-1')).toBe(false)
  })

  it('allows nested operations on different project ids in the same async chain', async () => {
    const calls: string[] = []

    const result = await lock.runExclusive('project-1', 'generateChapter', async () => {
      calls.push('p1-outer')
      const inner = await lock.runExclusive('project-2', 'generateChapter', async () => {
        calls.push('p2-inner')
        return 'p2-done'
      })
      calls.push('p1-after-inner')
      return { inner, final: 'p1-done' }
    })

    expect(result).toEqual({ inner: 'p2-done', final: 'p1-done' })
    expect(calls).toEqual(['p1-outer', 'p2-inner', 'p1-after-inner'])
    expect(lock.isLocked('project-1')).toBe(false)
    expect(lock.isLocked('project-2')).toBe(false)
  })

  it('auto-releases expired locks and allows new acquisition', async () => {
    // Acquire a lock and fast-forward past TTL
    const entered = deferred()
    const hanging = lock.runExclusive('project-1', 'slowOperation', async () => {
      entered.resolve()
      // Simulate a hanging operation by never resolving
      await new Promise(() => {}) // never resolves
      return 'never'
    })

    await entered.promise
    expect(lock.isLocked('project-1')).toBe(true)

    // Fast-forward past TTL (10 min)
    vi.advanceTimersByTime(11 * 60 * 1000)

    // New acquisition should succeed (expired lock is released)
    const result = await lock.runExclusive('project-1', 'newOperation', async () => 'recovered')
    expect(result).toBe('recovered')
    expect(lock.isLocked('project-1')).toBe(false)
  })

  it('rejects concurrent acquire before TTL expiry', async () => {
    const entered = deferred()
    const hanging = lock.runExclusive('project-1', 'quickOp', async () => {
      entered.resolve()
      await new Promise(() => {}) // never resolves
      return 'never'
    })

    await entered.promise
    expect(lock.isLocked('project-1')).toBe(true)

    // Advance only 1 minute — still within TTL
    vi.advanceTimersByTime(60 * 1000)

    await expect(
      lock.runExclusive('project-1', 'otherOp', async () => 'should-fail'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROJECT_BUSY,
      statusCode: 409,
    })
  })

  it('getLockDiagnostics returns correct state for unlocked project', () => {
    const diag = lock.getLockDiagnostics('nonexistent')
    expect(diag).toEqual({ locked: false })
  })

  it('getLockDiagnostics returns correct state for locked project', async () => {
    const release = deferred()
    const op = lock.runExclusive('project-1', 'testOp', async () => {
      await release.promise
      return 'done'
    })

    // Small delay to let the lock acquire
    await new Promise(process.nextTick)

    const diag = lock.getLockDiagnostics('project-1')
    expect(diag.locked).toBe(true)
    expect(diag.operation).toBe('testOp')
    expect(diag.acquiredAt).toBeDefined()
    expect(diag.elapsed).toBeGreaterThanOrEqual(0)
    expect(diag.isExpired).toBe(false)

    release.resolve()
    await op
  })

  it('getLockDiagnostics detects expired locks', async () => {
    const entered = deferred()
    const op = lock.runExclusive('project-1', 'slowOp', async () => {
      entered.resolve()
      await new Promise(() => {})
      return 'never'
    })
    await entered.promise

    vi.advanceTimersByTime(11 * 60 * 1000)

    // getLockDiagnostics is read-only; it reports the lock as still present
    // but with isExpired: true.  The lock is only cleaned up on the next
    // runExclusive call (which calls releaseExpired()).
    const diag = lock.getLockDiagnostics('project-1')
    expect(diag.locked).toBe(true)
    expect(diag.operation).toBe('slowOp')
    expect(diag.isExpired).toBe(true)
    expect(diag.elapsed).toBeGreaterThanOrEqual(10 * 60 * 1000)
  })

  it('forceRelease removes a lock', async () => {
    const entered = deferred()
    const op = lock.runExclusive('project-1', 'stuckOp', async () => {
      entered.resolve()
      await new Promise(() => {})
      return 'never'
    })
    await entered.promise

    expect(lock.isLocked('project-1')).toBe(true)
    const released = lock.forceRelease('project-1')
    expect(released).toBe(true)
    expect(lock.isLocked('project-1')).toBe(false)

    // Now a new operation should succeed
    const result = await lock.runExclusive('project-1', 'recoveryOp', async () => 'ok')
    expect(result).toBe('ok')
  })

  it('forceRelease returns false for non-existent lock', () => {
    expect(lock.forceRelease('nonexistent')).toBe(false)
  })

  it('getAllDiagnostics returns all locked projects', async () => {
    const release1 = deferred()
    const release2 = deferred()

    const op1 = lock.runExclusive('project-1', 'op1', async () => {
      await release1.promise
      return 'done'
    })
    const op2 = lock.runExclusive('project-2', 'op2', async () => {
      await release2.promise
      return 'done'
    })

    await new Promise(process.nextTick)

    const all = lock.getAllDiagnostics()
    expect(Object.keys(all).sort()).toEqual(['project-1', 'project-2'])
    expect(all['project-1'].locked).toBe(true)
    expect(all['project-1'].operation).toBe('op1')
    expect(all['project-2'].locked).toBe(true)
    expect(all['project-2'].operation).toBe('op2')

    release1.resolve()
    release2.resolve()
    await Promise.all([op1, op2])
  })
})