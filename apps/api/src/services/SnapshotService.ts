import { snapshotRepository } from '../repositories/SnapshotRepository'
import { temporalStateService } from './TemporalStateService'
import { eventLogRepository } from '../repositories/EventLogRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { logger } from '../utils/logger'

function parseJsonField(val: any, fallback: any = null) {
  if (!val) return fallback
  if (typeof val === 'string') { try { return JSON.parse(val) } catch { return fallback } }
  return val
}

export class SnapshotService {
  async maybeCreateAutoSnapshot(projectId: string, chapterNo: number) {
    if (chapterNo % 5 !== 0) return null
    // Check if snapshot already exists for this chapter
    const existing = await snapshotRepository.findMany(projectId)
    const alreadyExists = existing.find((s: any) => s.chapterNo === chapterNo && s.snapshotType === 'AUTO_CHAPTER_INTERVAL')
    if (alreadyExists) return null
    return this.createSnapshot({ projectId, chapterNo, snapshotType: 'AUTO_CHAPTER_INTERVAL' })
  }

  async createSnapshot(input: { projectId: string; chapterNo: number; snapshotType: string; title?: string; createdBy?: string }) {
    const { projectId, chapterNo, snapshotType } = input

    // Assemble snapshot data
    const temporalState = await temporalStateService.getStateForContext(projectId)
    const importantEvents = await eventLogRepository.findMany({ projectId, minImportance: 3, limit: 20 })
    const summaries = await chapterSummaryRepository.findRecentByProject(projectId, chapterNo + 1, 5)
    const charStates = await characterStateRepository.findLatestStates(projectId)
    const foreshadowing = await foreshadowingRepository.findOpenByProject(projectId)

    const stateData = {
      story: { phase: temporalState?.currentArcSummary || '' },
      characters: charStates.map((s: any) => ({ name: s.characterName, location: s.location, powerLevel: s.powerLevel })),
      conflicts: temporalState?.activeConflicts || [],
      foreshadowing: foreshadowing.map((f: any) => ({ content: f.content, importance: f.importance })),
      worldState: temporalState?.worldState || {},
      relationshipState: temporalState?.relationshipState || {},
    }

    const title = input.title || (snapshotType === 'AUTO_CHAPTER_INTERVAL'
      ? '第' + chapterNo + '章自动快照'
      : '手动快照 - 第' + chapterNo + '章')

    const summaryParts = []
    if (temporalState?.globalStorySummary) summaryParts.push(temporalState.globalStorySummary.substring(0, 200))
    summaryParts.push('活跃冲突: ' + (temporalState?.activeConflicts?.length || 0))
    summaryParts.push('未回收伏笔: ' + (foreshadowing.length))

    const snapshot = await snapshotRepository.create({
      projectId,
      snapshotType,
      chapterNo,
      title,
      summary: summaryParts.join(' | '),
      stateData,
      includedEvents: importantEvents.map((e: any) => e.id),
      includedChapters: summaries.map((s: any) => s.chapterNo),
      createdBy: input.createdBy || 'system',
    })

    logger.info('Snapshot created for project ' + projectId + ' chapter ' + chapterNo + ' type=' + snapshotType)
    return snapshot
  }

  async listByProject(projectId: string) {
    const snapshots = await snapshotRepository.findMany(projectId)
    return snapshots.map((s: any) => ({
      ...s,
      stateData: parseJsonField(s.stateData, {}),
      includedEvents: parseJsonField(s.includedEvents, []),
      includedChapters: parseJsonField(s.includedChapters, []),
    }))
  }

  async getById(snapshotId: string) {
    const snapshot = await snapshotRepository.findById(snapshotId)
    if (!snapshot) return null
    return {
      ...snapshot,
      stateData: parseJsonField(snapshot.stateData, {}),
      includedEvents: parseJsonField(snapshot.includedEvents, []),
      includedChapters: parseJsonField(snapshot.includedChapters, []),
    }
  }

  async getLatestBeforeChapter(projectId: string, chapterNo: number) {
    const snapshot = await snapshotRepository.findLatestBeforeChapter(projectId, chapterNo)
    if (!snapshot) return null
    return {
      ...snapshot,
      stateData: parseJsonField(snapshot.stateData, {}),
      includedEvents: parseJsonField(snapshot.includedEvents, []),
      includedChapters: parseJsonField(snapshot.includedChapters, []),
    }
  }
}

export const snapshotService = new SnapshotService()
