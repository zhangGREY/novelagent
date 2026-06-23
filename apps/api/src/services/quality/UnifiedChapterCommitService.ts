import { QualityStepType } from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { eventLogService } from '../EventLogService'
import { liveStateCacheService } from '../LiveStateCacheService'
import { snapshotService } from '../SnapshotService'
import { temporalStateService } from '../TemporalStateService'
import { storyCanonService, ProposedCanonFact } from '../canon/StoryCanonService'
import { qualityStepExecutor } from './QualityStepExecutor'
import { promptService } from '../PromptService'

function json(value: unknown) {
  return value === undefined ? undefined : JSON.stringify(value)
}

export class UnifiedChapterCommitService {
  async commit(input: {
    runId: string
    projectId: string
    chapterNo: number
    chapterId: string
    title: string
    content: string
    sourceId: string
  }) {
    const prompt = promptService.render('quality_memory_extract', {
      chapterNo: input.chapterNo,
      title: input.title,
      content: input.content,
    })
    const extraction = await qualityStepExecutor.execute<any>({
      runId: input.runId,
      stepType: QualityStepType.MEMORY_EXTRACTION,
      role: 'memoryExtractor',
      stage: 'quality_memory_extract',
      round: 1,
      input: {
        chapterNo: input.chapterNo,
        title: input.title,
        content: input.content,
      },
      prompt,
    })
    const data = extraction.data
    const persisted = await prisma.$transaction(async (tx) => {
      const summaryData = data.summary || {}
      const summary = await tx.chapterSummary.upsert({
        where: {
          projectId_chapterNo: {
            projectId: input.projectId,
            chapterNo: input.chapterNo,
          },
        },
        update: {
          title: input.title,
          summary: summaryData.summary || '',
          keyEvents: json(summaryData.keyEvents),
          characterChanges: json(summaryData.characterChanges),
          newClues: json(summaryData.newClues),
          newForeshadowing: json(summaryData.newForeshadowing),
          resolvedForeshadowing: json(summaryData.resolvedForeshadowing),
          unresolvedConflicts: json(summaryData.unresolvedConflicts),
          nextChapterHint: summaryData.nextChapterHint,
          rawResponse: JSON.stringify(data),
        },
        create: {
          projectId: input.projectId,
          chapterNo: input.chapterNo,
          title: input.title,
          summary: summaryData.summary || '',
          keyEvents: json(summaryData.keyEvents),
          characterChanges: json(summaryData.characterChanges),
          newClues: json(summaryData.newClues),
          newForeshadowing: json(summaryData.newForeshadowing),
          resolvedForeshadowing: json(summaryData.resolvedForeshadowing),
          unresolvedConflicts: json(summaryData.unresolvedConflicts),
          nextChapterHint: summaryData.nextChapterHint,
          rawResponse: JSON.stringify(data),
        },
      })

      let events = await tx.storyEvent.findMany({
        where: { projectId: input.projectId, chapterNo: input.chapterNo },
      })
      if (events.length === 0) {
        for (const event of data.events || []) {
          await tx.storyEvent.create({
            data: {
              projectId: input.projectId,
              chapterNo: input.chapterNo,
              eventType: event.eventType || 'PLOT_ADVANCE',
              title: event.title || '',
              description: event.description || '',
              involvedCharacters: json(event.involvedCharacters),
              location: event.location,
              cause: event.cause,
              consequence: event.consequence,
              importance: event.importance || 3,
              rawResponse: JSON.stringify(event),
            },
          })
        }
        events = await tx.storyEvent.findMany({
          where: { projectId: input.projectId, chapterNo: input.chapterNo },
        })
      }

      let characterStates = await tx.characterState.findMany({
        where: { projectId: input.projectId, chapterNo: input.chapterNo },
      })
      if (characterStates.length === 0) {
        for (const state of data.characterStates || []) {
          await tx.characterState.create({
            data: {
              projectId: input.projectId,
              chapterNo: input.chapterNo,
              characterName: state.characterName,
              location: state.location,
              physicalStatus: state.physicalStatus,
              powerLevel: state.powerLevel,
              currentGoal: state.currentGoal,
              emotionalState: state.emotionalState,
              relationshipState: json(state.relationshipState),
              knownSecrets: json(state.knownSecrets),
              injuriesOrLimits: json(state.injuriesOrLimits),
              recentActions: json(state.recentActions),
              rawResponse: JSON.stringify(state),
            },
          })
        }
        characterStates = await tx.characterState.findMany({
          where: { projectId: input.projectId, chapterNo: input.chapterNo },
        })
      }

      const foreshadowing = []
      for (const item of data.foreshadowing || []) {
        let stored = await tx.foreshadowingItem.findFirst({
          where: {
            projectId: input.projectId,
            createdChapterNo: input.chapterNo,
            content: item.content,
          },
        })
        if (!stored) {
          stored = await tx.foreshadowingItem.create({
            data: {
              projectId: input.projectId,
              createdChapterNo: input.chapterNo,
              content: item.content,
              purpose: item.purpose,
              relatedCharacters: json(item.relatedCharacters),
              expectedResolveChapterNo: item.expectedResolveChapterNo,
              importance: item.importance || 3,
              status: 'OPEN',
              rawResponse: JSON.stringify(item),
            },
          })
        }
        foreshadowing.push(stored)
      }

      const existingEvaluation = await tx.experienceEvaluation.findFirst({
        where: { projectId: input.projectId, chapterNo: input.chapterNo },
      })
      if (!existingEvaluation && data.qualityMetrics) {
        const metrics = data.qualityMetrics
        await tx.experienceEvaluation.create({
          data: {
            projectId: input.projectId,
            chapterId: input.chapterId,
            chapterNo: input.chapterNo,
            overallScore: metrics.overallScore || 0,
            coolPointScore: metrics.coolPointScore,
            conflictScore: metrics.conflictScore,
            rhythmScore: metrics.rhythmScore,
            hookScore: metrics.hookScore,
            characterScore: metrics.characterScore,
            commercialScore: metrics.commercialScore,
            rawResponse: JSON.stringify(metrics),
          },
        })
      }
      if (data.tension) {
        // Map LLM output field names to Prisma TensionCurvePoint schema fields
        const t = data.tension as Record<string, unknown>
        const tensionData = {
          conflictLevel: typeof t.conflictLevel === 'number' ? t.conflictLevel
            : typeof t.openingTension === 'number' ? t.openingTension : 0,
          coolPointLevel: typeof t.coolPointLevel === 'number' ? t.coolPointLevel
            : typeof t.climaxTension === 'number' ? t.climaxTension : 0,
          crisisLevel: typeof t.crisisLevel === 'number' ? t.crisisLevel
            : typeof t.closingTension === 'number' ? t.closingTension : 0,
          emotionLevel: typeof t.emotionLevel === 'number' ? t.emotionLevel : 0,
          infoDensity: typeof t.infoDensity === 'number' ? t.infoDensity : 0,
          hookLevel: typeof t.hookLevel === 'number' ? t.hookLevel : 0,
          overallTension: typeof t.overallTension === 'number' ? t.overallTension
            : typeof t.averageTension === 'number' ? t.averageTension : 0,
        }
        await tx.tensionCurvePoint.upsert({
          where: {
            projectId_chapterNo: {
              projectId: input.projectId,
              chapterNo: input.chapterNo,
            },
          },
          update: { ...tensionData, chapterId: input.chapterId },
          create: {
            projectId: input.projectId,
            chapterId: input.chapterId,
            chapterNo: input.chapterNo,
            ...tensionData,
          },
        })
      }
      await storyCanonService.applyAcceptedFacts(
        input.projectId,
        input.chapterNo,
        input.sourceId,
        (data.canonFacts || []) as ProposedCanonFact[],
        tx,
      )
      return { summary, events, characterStates, foreshadowing }
    })

    const eventLogs = await eventLogService.createFromStoryEvents(
      input.projectId,
      input.chapterNo,
      persisted.events,
    )
    await temporalStateService.updateAfterChapterAccepted({
      projectId: input.projectId,
      chapterNo: input.chapterNo,
      chapterSummary: persisted.summary,
      eventLogs,
      characterStates: persisted.characterStates,
      foreshadowingItems: persisted.foreshadowing,
    })
    await liveStateCacheService.refresh(input.projectId)
    await snapshotService.maybeCreateAutoSnapshot(input.projectId, input.chapterNo)
    return persisted
  }
}

export const unifiedChapterCommitService = new UnifiedChapterCommitService()
