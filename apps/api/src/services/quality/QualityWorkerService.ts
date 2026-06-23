import { logger } from '../../utils/logger'
import { qualityJobRunner } from './QualityJobRunner'
import { qualityPipelineService } from './QualityPipelineService'

export class QualityWorkerService {
  private timer?: NodeJS.Timeout
  private draining = false

  async start(intervalMs = 1_000) {
    // A single-process V1 worker owns every RUNNING job. At process startup,
    // any such row necessarily belongs to the previous process and is recoverable immediately.
    await qualityJobRunner.recoverStale(0)
    if (!this.timer) {
      this.timer = setInterval(() => void this.drain(), intervalMs)
      this.timer.unref()
    }
    this.kick()
  }

  kick() {
    setTimeout(() => void this.drain(), 0)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
  }

  private async drain() {
    if (this.draining) return
    this.draining = true
    try {
      for (;;) {
        const run = await qualityJobRunner.claimNext()
        if (!run) break
        try {
          await qualityPipelineService.executeRun(run.id)
        } catch (error) {
          logger.error('Quality worker run failed', {
            runId: run.id,
            error: error instanceof Error ? error.message : String(error),
          })
        }
      }
    } finally {
      this.draining = false
    }
  }
}

export const qualityWorkerService = new QualityWorkerService()
