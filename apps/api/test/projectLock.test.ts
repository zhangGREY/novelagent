import { describe, expect, it } from 'vitest'
import { ProjectLockManager } from '../src/utils/projectLock'
import { ErrorCode } from '../src/utils/errors'

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('ProjectLockManager', () => {
  it('rejects a separate concurrent operation for the same project', async () => {
    const lock = new ProjectLockManager()
    const entered = deferred()
    const release = deferred()

    const first = lock.runExclusive('project-1', 'generateChapter', async () => {
      entered.resolve()
      await release.promise
      return 'first'
    })

    await entered.promise

    await expect(
      lock.runExclusive('project-1', 'resetToStage', async () => 'second'),
    ).rejects.toMatchObject({
      code: ErrorCode.PROJECT_BUSY,
      statusCode: 409,
      details: { activeOperation: 'generateChapter' },
    })

    release.resolve()
    await expect(first).resolves.toBe('first')
  })

  it('allows nested operations in the same async call chain', async () => {
    const lock = new ProjectLockManager()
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
    const lock = new ProjectLockManager()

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
    const lock = new ProjectLockManager()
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
})
