import { temporalStateRepository } from '../repositories/TemporalStateRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { eventLogRepository } from '../repositories/EventLogRepository'
import { logger } from '../utils/logger'

function parseJsonField(val: any, fallback: any = null) {
  if (!val) return fallback
  if (typeof val === 'string') { try { return JSON.parse(val) } catch { return fallback } }
  return val
}

export class TemporalStateService {
  async initProjectState(projectId: string) {
    const existing = await temporalStateRepository.findByProjectId(projectId)
    if (existing) return existing
    return temporalStateRepository.create({
      projectId,
      currentChapterNo: 0,
      globalStorySummary: '',
      activeConflicts: [],
      activeForeshadowing: [],
      activeCharacters: [],
      currentLocations: [],
      worldState: {},
      relationshipState: {},
    })
  }

  async getByProjectId(projectId: string) {
    const state = await temporalStateRepository.findByProjectId(projectId)
    if (!state) return null
    return this.parseState(state)
  }

  async updateAfterChapterAccepted(input: {
    projectId: string
    chapterNo: number
    chapterSummary?: any
    eventLogs?: any[]
    characterStates?: any[]
    foreshadowingItems?: any[]
  }) {
    const { projectId, chapterNo } = input
    let state = await temporalStateRepository.findByProjectId(projectId)
    if (!state) state = await this.initProjectState(projectId)

    // Protection: Prevent TemporalState regression (older chapter overwriting newer state)
    const currentChapterNo = state.currentChapterNo || 0
    if (chapterNo <= currentChapterNo) {
      logger.warn(`TemporalState regression blocked: attempt to update chapter ${chapterNo} when current is ${currentChapterNo} for project ${projectId}`)
      return this.getByProjectId(projectId)
    }

    // Build updated state
    const activeConflicts = parseJsonField(state.activeConflicts, [])
    const activeForeshadowing = parseJsonField(state.activeForeshadowing, [])
    const prevCharacters = parseJsonField(state.activeCharacters, [])
    const prevLocations = parseJsonField(state.currentLocations, [])
    const worldState = parseJsonField(state.worldState, {})
    const relationshipState = parseJsonField(state.relationshipState, {})

    // Update from events: handle conflict changes
    if (input.eventLogs && input.eventLogs.length > 0) {
      for (const evt of input.eventLogs) {
        if (evt.eventType === 'CONFLICT_START' || evt.eventType === 'CONFLICT_ESCALATE') {
          if (!activeConflicts.find((c: any) => c.title === evt.title)) {
            activeConflicts.push({ title: evt.title, status: evt.eventType === 'CONFLICT_START' ? 'active' : 'escalating', detail: evt.detail })
          }
        } else if (evt.eventType === 'CONFLICT_RESOLVE') {
          const idx = activeConflicts.findIndex((c: any) => c.title === evt.title)
          if (idx >= 0) activeConflicts.splice(idx, 1)
        }
      }
    }

    // Update from foreshadowing items
    const allForeshadowing = await foreshadowingRepository.findOpenByProject(projectId)
    const updatedForeshadowing = allForeshadowing.map((f: any) => ({
      id: f.id, content: f.content, importance: f.importance,
      createdChapterNo: f.createdChapterNo, expectedResolveChapterNo: f.expectedResolveChapterNo,
    }))

    // Update from character states
    const latestStates = await characterStateRepository.findLatestStates(projectId)
    const updatedCharacters = latestStates.map((s: any) => ({
      characterName: s.characterName, location: s.location, powerLevel: s.powerLevel,
      currentGoal: s.currentGoal, emotionalState: s.emotionalState,
    }))

    // Update world state and relationship from character states
    for (const cs of (input.characterStates || [])) {
      if (cs.relationshipState) {
        const rels = typeof cs.relationshipState === 'string' ? parseJsonField(cs.relationshipState, {}) : cs.relationshipState
        Object.assign(relationshipState, rels)
      }
    }

    // Update global story summary
    let globalStorySummary = state.globalStorySummary || ''
    if (input.chapterSummary) {
      const summaryText = input.chapterSummary.summary || ''
      if (summaryText) {
        globalStorySummary = globalStorySummary
          ? globalStorySummary + '\n' + summaryText
          : summaryText
        // Keep summary under 3000 chars
        if (globalStorySummary.length > 3000) {
          globalStorySummary = globalStorySummary.substring(globalStorySummary.length - 3000)
        }
      }
    }

    // Get latest event id
    const latestEvents = await eventLogRepository.findMany({ projectId, limit: 1 })
    const lastEventId = latestEvents.length > 0 ? latestEvents[0].id : state.lastEventId

    // Update locations from character states
    const locations = new Set<string>()
    for (const c of updatedCharacters) {
      if (c.location) locations.add(c.location)
    }

    await temporalStateRepository.update(state.id, {
      currentChapterNo: chapterNo,
      globalStorySummary,
      activeConflicts,
      activeForeshadowing: updatedForeshadowing,
      activeCharacters: updatedCharacters,
      currentLocations: Array.from(locations),
      worldState,
      relationshipState,
      lastEventId,
    })

    logger.info('TemporalState updated for project ' + projectId + ' chapter ' + chapterNo)
    return this.getByProjectId(projectId)
  }

  async rebuildFromHistory(projectId: string) {
    const summaries = await chapterSummaryRepository.findByProject(projectId)
    const events = await storyEventRepository.findByProject(projectId)
    const charStates = await characterStateRepository.findLatestStates(projectId)
    const foreshadowing = await foreshadowingRepository.findOpenByProject(projectId)

    const activeConflicts: any[] = []
    for (const evt of events) {
      if (evt.eventType === 'CONFLICT_START' || evt.eventType === 'CONFLICT_ESCALATE') {
        if (!activeConflicts.find((c: any) => c.title === evt.title)) {
          activeConflicts.push({ title: evt.title, status: 'active', detail: evt.description })
        }
      }
    }

    const globalStorySummary = summaries.map((s: any) => s.summary).filter(Boolean).join('\n').substring(0, 3000)
    const activeCharacters = charStates.map((s: any) => ({
      characterName: s.characterName, location: s.location, powerLevel: s.powerLevel,
      currentGoal: s.currentGoal, emotionalState: s.emotionalState,
    }))
    const activeF = foreshadowing.map((f: any) => ({
      id: f.id, content: f.content, importance: f.importance,
      createdChapterNo: f.createdChapterNo, expectedResolveChapterNo: f.expectedResolveChapterNo,
    }))
    const locations = new Set<string>()
    for (const c of activeCharacters) { if (c.location) locations.add(c.location) }

    const maxChapterNo = summaries.length > 0 ? Math.max(...summaries.map((s: any) => s.chapterNo)) : 0

    await temporalStateRepository.upsertByProjectId(projectId, {
      currentChapterNo: maxChapterNo,
      globalStorySummary,
      activeConflicts,
      activeForeshadowing: activeF,
      activeCharacters,
      currentLocations: Array.from(locations),
      worldState: {},
      relationshipState: {},
    })

    logger.info('TemporalState rebuilt for project ' + projectId)
    return this.getByProjectId(projectId)
  }

  async getStateForContext(projectId: string) {
    return this.getByProjectId(projectId)
  }

  private parseState(state: any) {
    return {
      ...state,
      activeConflicts: parseJsonField(state.activeConflicts, []),
      activeForeshadowing: parseJsonField(state.activeForeshadowing, []),
      activeCharacters: parseJsonField(state.activeCharacters, []),
      currentLocations: parseJsonField(state.currentLocations, []),
      worldState: parseJsonField(state.worldState, {}),
      powerSystemState: parseJsonField(state.powerSystemState, null),
      relationshipState: parseJsonField(state.relationshipState, {}),
    }
  }
}

export const temporalStateService = new TemporalStateService()
