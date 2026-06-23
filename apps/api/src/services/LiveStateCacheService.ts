import { liveStateCacheRepository } from '../repositories/LiveStateCacheRepository'
import { temporalStateService } from './TemporalStateService'
import { eventLogRepository } from '../repositories/EventLogRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { logger } from '../utils/logger'

function parseJsonField(val: any, fallback: any = null) {
  if (!val) return fallback
  if (typeof val === 'string') { try { return JSON.parse(val) } catch { return fallback } }
  return val
}

export class LiveStateCacheService {
  async init(projectId: string) {
    const existing = await liveStateCacheRepository.findByProjectId(projectId)
    if (existing) return existing

    return liveStateCacheRepository.create({
      projectId,
      cacheData: {
        activeCharacters: [],
        activeLocations: [],
        activeConflicts: [],
        activeForeshadowing: [],
        recentEvents: [],
        recentSummaries: [],
        lastRefreshedAt: new Date().toISOString(),
      },
    })
  }

  async get(projectId: string) {
    const cache = await liveStateCacheRepository.findByProjectId(projectId)
    if (!cache) return null
    return {
      ...cache,
      cacheData: parseJsonField(cache.cacheData, {}),
    }
  }

  async refresh(projectId: string) {
    const temporalState = await temporalStateService.getStateForContext(projectId)
    const recentEvents = await eventLogRepository.findMany({ projectId, limit: 10 })
    const recentSummaries = await chapterSummaryRepository.findByProject(projectId)

    const cacheData = {
      activeCharacters: temporalState?.activeCharacters || [],
      activeLocations: temporalState?.currentLocations || [],
      activeConflicts: temporalState?.activeConflicts || [],
      activeForeshadowing: temporalState?.activeForeshadowing || [],
      recentEvents: recentEvents.slice(0, 10).map((e: any) => ({ id: e.id, title: e.title, eventType: e.eventType, importance: e.importance })),
      recentSummaries: recentSummaries.slice(-5).map((s: any) => ({ chapterNo: s.chapterNo, summary: s.summary?.substring(0, 100) })),
      lastRefreshedAt: new Date().toISOString(),
    }

    const existing = await liveStateCacheRepository.findByProjectId(projectId)
    if (existing) {
      await liveStateCacheRepository.update(existing.id, {
        cacheData,
        version: existing.version + 1,
      })
    } else {
      await liveStateCacheRepository.create({ projectId, cacheData })
    }

    logger.info('LiveStateCache refreshed for project ' + projectId)
    return this.get(projectId)
  }

  async updateCacheData(projectId: string, data: Record<string, any>) {
    const existing = await liveStateCacheRepository.findByProjectId(projectId)
    if (!existing) return this.init(projectId)

    const currentData = parseJsonField(existing.cacheData, {})
    const merged = { ...currentData, ...data }

    await liveStateCacheRepository.update(existing.id, {
      cacheData: merged,
      version: existing.version + 1,
    })

    return this.get(projectId)
  }
}

export const liveStateCacheService = new LiveStateCacheService()
