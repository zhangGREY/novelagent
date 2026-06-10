import { chapterVersionService } from './ChapterVersionService'
import { chapterSummaryGenerator } from './ChapterSummaryGenerator'
import { storyEventExtractor } from './StoryEventExtractor'
import { characterStateUpdater } from './CharacterStateUpdater'
import { foreshadowingTracker } from './ForeshadowingTracker'
import { eventLogService } from './EventLogService'
import { temporalStateService } from './TemporalStateService'
import { liveStateCacheService } from './LiveStateCacheService'
import { snapshotService } from './SnapshotService'
import { chapterRepository } from '../repositories/ChapterRepository'
import { chapterSummaryRepository } from '../repositories/ChapterSummaryRepository'
import { storyEventRepository } from '../repositories/StoryEventRepository'
import { characterStateRepository } from '../repositories/CharacterStateRepository'
import { foreshadowingRepository } from '../repositories/ForeshadowingRepository'
import { logger } from '../utils/logger'

export interface MemoryPipelineResult {
  chapterVersionCreated: boolean
  chapterSummaryId?: string
  eventLogCount: number
  characterStateCount: number
  foreshadowingCount: number
  temporalStateUpdated: boolean
  snapshotCreated: boolean
  snapshotId?: string
  liveStateCacheUpdated: boolean
  errors: string[]
}

export class MemoryPipelineService {
  async runAfterChapterAccepted(input: { projectId: string; chapterNo: number }): Promise<MemoryPipelineResult> {
    const { projectId, chapterNo } = input
    const result: MemoryPipelineResult = {
      chapterVersionCreated: false,
      eventLogCount: 0,
      characterStateCount: 0,
      foreshadowingCount: 0,
      temporalStateUpdated: false,
      snapshotCreated: false,
      liveStateCacheUpdated: false,
      errors: [],
    }

    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)

    // Step 1: Create ChapterVersion(ACCEPTED)
    try {
      if (chapter) {
        const content = chapter.finalContent || chapter.polishedContent || chapter.content
        await chapterVersionService.createVersion({
          projectId,
          chapterId: chapter.id,
          chapterNo,
          versionType: 'ACCEPTED',
          content,
          changeReason: 'Chapter accepted',
        })
        result.chapterVersionCreated = true
      }
    } catch (e) { result.errors.push('ChapterVersion: ' + String(e)); logger.warn('Pipeline step failed - ChapterVersion: ' + String(e)) }

    // Step 2: Ensure ChapterSummary exists
    let chapterSummary: any = null
    try {
      chapterSummary = await chapterSummaryRepository.findByProjectAndChapter(projectId, chapterNo)
      if (!chapterSummary) {
        await chapterSummaryGenerator.generate(projectId, chapterNo)
        chapterSummary = await chapterSummaryRepository.findByProjectAndChapter(projectId, chapterNo)
      }
      result.chapterSummaryId = chapterSummary?.id
    } catch (e) { result.errors.push('ChapterSummary: ' + String(e)); logger.warn('Pipeline step failed - ChapterSummary: ' + String(e)) }

    // Step 3: Ensure StoryEvents exist
    let eventLogs: any[] = []
    try {
      let events = await storyEventRepository.findByChapter(projectId, chapterNo)
      if (events.length === 0) {
        await storyEventExtractor.extract(projectId, chapterNo)
        events = await storyEventRepository.findByChapter(projectId, chapterNo)
      }

      // Step 4: Sync StoryEvents to EventLog
      if (events.length > 0) {
        eventLogs = await eventLogService.createFromStoryEvents(projectId, chapterNo, events)
        result.eventLogCount = eventLogs.length
      }
    } catch (e) { result.errors.push('StoryEvent/EventLog: ' + String(e)); logger.warn('Pipeline step failed - StoryEvent/EventLog: ' + String(e)) }

    // Step 5: Ensure CharacterStates exist
    let charStates: any[] = []
    try {
      charStates = await characterStateRepository.findByChapter(projectId, chapterNo)
      if (charStates.length === 0) {
        await characterStateUpdater.update(projectId, chapterNo)
        charStates = await characterStateRepository.findByChapter(projectId, chapterNo)
      }
      result.characterStateCount = charStates.length
    } catch (e) { result.errors.push('CharacterState: ' + String(e)); logger.warn('Pipeline step failed - CharacterState: ' + String(e)) }

    // Step 6: Ensure ForeshadowingItems exist
    let foreshadowing: any[] = []
    try {
      foreshadowing = await foreshadowingRepository.findByChapter(projectId, chapterNo)
      if (foreshadowing.length === 0) {
        await foreshadowingTracker.track(projectId, chapterNo)
        foreshadowing = await foreshadowingRepository.findByChapter(projectId, chapterNo)
      }
      result.foreshadowingCount = foreshadowing.length
    } catch (e) { result.errors.push('Foreshadowing: ' + String(e)); logger.warn('Pipeline step failed - Foreshadowing: ' + String(e)) }

    // Step 7: Update TemporalState (reuses data from steps 3-6)
    try {
      // Supplement eventLogs with additional recent logs if needed
      if (eventLogs.length === 0) {
        eventLogs = await eventLogService.listByProject(projectId, { chapterNo, limit: 50 })
      }
      // Supplement foreshadowing with project-wide items if step 6 only fetched chapter-scoped
      if (foreshadowing.length === 0) {
        foreshadowing = await foreshadowingRepository.findByProject(projectId)
      }

      logger.info(`MemoryPipeline Step 7 - Updating TemporalState for project ${projectId} chapter ${chapterNo}: eventLogs=${eventLogs.length}, charStates=${charStates.length}, foreshadowing=${foreshadowing.length}`)

      await temporalStateService.updateAfterChapterAccepted({
        projectId,
        chapterNo,
        chapterSummary,
        eventLogs,
        characterStates: charStates,
        foreshadowingItems: foreshadowing,
      })
      result.temporalStateUpdated = true
      logger.info(`MemoryPipeline Step 7 - TemporalState updated successfully for project ${projectId} chapter ${chapterNo}`)
    } catch (e) {
      const errorMsg = 'TemporalState: ' + String(e)
      result.errors.push(errorMsg)
      logger.error(`MemoryPipeline Step 7 FAILED for project ${projectId} chapter ${chapterNo}: ${errorMsg}`)
    }

    // Step 8: Refresh LiveStateCache
    try {
      await liveStateCacheService.refresh(projectId)
      result.liveStateCacheUpdated = true
    } catch (e) { result.errors.push('LiveStateCache: ' + String(e)); logger.warn('Pipeline step failed - LiveStateCache: ' + String(e)) }

    // Step 9: Maybe create auto Snapshot
    try {
      const snapshot = await snapshotService.maybeCreateAutoSnapshot(projectId, chapterNo)
      if (snapshot) {
        result.snapshotCreated = true
        result.snapshotId = snapshot.id
      }
    } catch (e) { result.errors.push('Snapshot: ' + String(e)); logger.warn('Pipeline step failed - Snapshot: ' + String(e)) }

    logger.info('MemoryPipeline completed for project ' + projectId + ' chapter ' + chapterNo + ': ' + JSON.stringify({ ...result, errors: result.errors.length + ' errors' }))
    return result
  }
}

export const memoryPipelineService = new MemoryPipelineService()
