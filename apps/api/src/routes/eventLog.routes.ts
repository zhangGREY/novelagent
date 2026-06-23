import { FastifyInstance } from 'fastify'
import { eventLogService } from '../services/EventLogService'
import { projectIdParam, eventIdParam } from '../utils/routeSchemas'

function parseJsonField(val: any, fallback: any = null) {
  if (!val) return fallback
  if (typeof val === 'string') { try { return JSON.parse(val) } catch { return fallback } }
  return val
}

function parseEventLog(e: any) {
  return {
    ...e,
    participants: parseJsonField(e.participants, []),
    relatedCharacters: parseJsonField(e.relatedCharacters, []),
    relatedLocations: parseJsonField(e.relatedLocations, []),
    relatedFactions: parseJsonField(e.relatedFactions, []),
    relatedForeshadowing: parseJsonField(e.relatedForeshadowing, []),
  }
}

export async function eventLogRoutes(server: FastifyInstance) {
  server.get('/projects/:id/event-logs', { schema: { params: projectIdParam } }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const query = request.query as any
    const events = await eventLogService.listByProject(id, {
      chapterNo: query.chapterNo ? parseInt(query.chapterNo) : undefined,
      eventType: query.eventType,
      minImportance: query.minImportance ? parseInt(query.minImportance) : undefined,
      characterName: query.characterName,
      limit: query.limit ? parseInt(query.limit) : 50,
    })
    return { success: true, data: events.map(parseEventLog) }
  })

  server.get('/projects/:id/event-logs/:eventId', { schema: { params: eventIdParam } }, async (request, reply) => {
    const { eventId } = request.params as { eventId: string }
    const event = await eventLogService.getById(eventId)
    if (!event) return { success: false, error: { code: 'EVENT_LOG_NOT_FOUND', message: 'Event not found' } }
    return { success: true, data: parseEventLog(event) }
  })
}
