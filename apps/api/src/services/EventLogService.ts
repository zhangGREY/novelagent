import { eventLogRepository } from '../repositories/EventLogRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { logger } from '../utils/logger'

export class EventLogService {
  async createFromStoryEvents(projectId: string, chapterNo: number, storyEvents: any[]) {
    const created = []
    for (const se of storyEvents) {
      // Check idempotency via sourceId
      const existing = await eventLogRepository.findMany({ projectId, chapterNo, limit: 100 })
      const alreadySynced = existing.find((e: any) => e.sourceId === se.id)
      if (alreadySynced) continue

      const eventLog = await eventLogRepository.create({
        projectId,
        chapterNo,
        eventType: se.eventType || 'PLOT_ADVANCE',
        title: se.title || '',
        detail: se.description || se.detail || '',
        participants: se.involvedCharacters || [],
        relatedCharacters: se.involvedCharacters || [],
        relatedLocations: se.location ? [se.location] : [],
        cause: se.cause || null,
        consequence: se.consequence || null,
        impactScope: se.importance >= 4 ? (se.importance >= 5 ? 'global' : 'volume') : 'arc',
        importance: se.importance || 3,
        source: 'story_event_sync',
        sourceId: se.id,
      })
      created.push(eventLog)
    }
    logger.info('Created ' + created.length + ' EventLog entries from StoryEvents for project ' + projectId + ' chapter ' + chapterNo)
    return created
  }

  async listByProject(projectId: string, query?: { chapterNo?: number; eventType?: string; minImportance?: number; characterName?: string; limit?: number }) {
    return eventLogRepository.findMany({ projectId, ...query })
  }

  async getById(eventId: string) {
    return eventLogRepository.findById(eventId)
  }

  async getImportantEventsForContext(projectId: string, currentChapterNo: number, limit: number = 10) {
    const events = await eventLogRepository.findMany({
      projectId,
      minImportance: 4,
      limit: 20,
    })
    // Prioritize recent events and current volume
    return events
      .filter((e: any) => e.importance >= 4)
      .sort((a: any, b: any) => b.importance - a.importance || b.chapterNo - a.chapterNo)
      .slice(0, limit)
  }

  async getRelatedEvents(projectId: string, input: {
    characterNames?: string[]
    foreshadowingIds?: string[]
    locationNames?: string[]
    minImportance?: number
    limit?: number
  }) {
    const allEvents = await eventLogRepository.findMany({
      projectId,
      minImportance: input.minImportance || 2,
      limit: 50,
    })

    let filtered = allEvents
    if (input.characterNames && input.characterNames.length > 0) {
      filtered = filtered.filter((e: any) => {
        const chars = e.relatedCharacters ? (typeof e.relatedCharacters === 'string' ? JSON.parse(e.relatedCharacters) : e.relatedCharacters) : []
        return input.characterNames!.some(name => chars.includes(name))
      })
    }
    if (input.locationNames && input.locationNames.length > 0) {
      filtered = filtered.filter((e: any) => {
        const locs = e.relatedLocations ? (typeof e.relatedLocations === 'string' ? JSON.parse(e.relatedLocations) : e.relatedLocations) : []
        return input.locationNames!.some(name => locs.includes(name))
      })
    }

    return filtered.slice(0, input.limit || 10)
  }
}

export const eventLogService = new EventLogService()
