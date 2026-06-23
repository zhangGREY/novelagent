import {
  evaluateQualityGate,
  QualityIssueSeverity,
  QualityRunStatus,
  QualityStepType,
} from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { chapterVersionService } from '../ChapterVersionService'
import { storyCanonService, ProposedCanonFact } from '../canon/StoryCanonService'
import { projectLock } from '../../utils/projectLock'
import { AppError, ErrorCode } from '../../utils/errors'
import { qualityStepExecutor } from './QualityStepExecutor'
import { qualityJobRunner } from './QualityJobRunner'
import { promptService } from '../PromptService'
import {
  chapterComposer,
  scenePlanner,
  sceneValidator,
  sceneWriter,
} from '../scene/V30SceneServices'

const STEP_CONFIG = {
  [QualityStepType.BRIEF]: { role: 'planner', stage: 'quality_brief' },
  [QualityStepType.DRAFT]: { role: 'writer', stage: 'quality_draft' },
  [QualityStepType.CONSISTENCY_REVIEW]: { role: 'consistencyReviewer', stage: 'quality_consistency_review' },
  [QualityStepType.NARRATIVE_REVIEW]: { role: 'narrativeReviewer', stage: 'quality_narrative_review' },
  [QualityStepType.STYLE_REVIEW]: { role: 'styleReviewer', stage: 'quality_style_review' },
  [QualityStepType.REVISION]: { role: 'editor', stage: 'quality_revision' },
  [QualityStepType.FINAL_REVIEW]: { role: 'finalReviewer', stage: 'quality_final_review' },
} as const

function asFacts(value: unknown): ProposedCanonFact[] {
  if (!Array.isArray(value)) return []
  return value.filter((fact: any) =>
    fact && fact.category && fact.subject && fact.predicate && fact.value !== undefined
  )
}

export class QualityPipelineService {
  async executeRun(runId: string) {
    const initial = await prisma.qualityRun.findUnique({ where: { id: runId } })
    if (!initial) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
    return projectLock.runExclusive(initial.projectId, `qualityRun:${runId}`, async () => {
      const run = await prisma.qualityRun.findUnique({ where: { id: runId } })
      if (!run) throw new AppError(ErrorCode.VALIDATION_ERROR, 'Quality run not found', 404)
      if (run.status === QualityRunStatus.WAITING_AUTHOR || run.status === QualityRunStatus.COMPLETED) {
        return run
      }
      if (run.status === QualityRunStatus.CANCELLED) {
        throw new AppError(ErrorCode.QUALITY_RUN_CANCELLED, 'Quality run is cancelled', 409)
      }

      try {
        await storyCanonService.seedPlanningFacts(run.projectId)
        const context = await this.buildInputSnapshot(run.projectId, run.chapterNo)
        await prisma.qualityRun.update({
          where: { id: run.id },
          data: {
            status: QualityRunStatus.RUNNING,
            inputSnapshot: JSON.stringify(context),
            heartbeatAt: new Date(),
            errorMessage: null,
          },
        })

        const draft = run.mode === 'scene'
          ? await this.generateSceneCandidate(run)
          : await this.generateChapterCandidate(run, context)
        if (!draft.title || !draft.content) {
          throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, '候选正文缺少标题或正文')
        }
        const chapter = await prisma.novelChapter.upsert({
          where: {
            projectId_chapterNo: { projectId: run.projectId, chapterNo: run.chapterNo },
          },
          update: {
            title: draft.title,
            content: draft.content,
            status: 'QUALITY_REVIEWING',
            generationMode: run.mode,
            wordCount: String(draft.content).replace(/\s+/g, '').length,
          },
          create: {
            projectId: run.projectId,
            chapterNo: run.chapterNo,
            title: draft.title,
            content: draft.content,
            status: 'QUALITY_REVIEWING',
            generationMode: run.mode,
            wordCount: String(draft.content).replace(/\s+/g, '').length,
          },
        })
        const draftVersion = await chapterVersionService.createVersion({
          projectId: run.projectId,
          chapterId: chapter.id,
          chapterNo: run.chapterNo,
          versionType: 'QUALITY_DRAFT',
          title: draft.title,
          content: draft.content,
          changeReason: 'Quality pipeline candidate draft',
          source: 'quality_pipeline',
          operationKey: `${run.id}:draft:1`,
          qualityRunId: run.id,
        })
        await prisma.qualityRun.update({
          where: { id: run.id },
          data: { draftVersionId: draftVersion.id },
        })

        const consistency = await this.executeStep<any>(
          run.id,
          QualityStepType.CONSISTENCY_REVIEW,
          1,
          { chapterNo: run.chapterNo, context, content: draft.content },
        )
        const narrative = await this.executeStep<any>(
          run.id,
          QualityStepType.NARRATIVE_REVIEW,
          1,
          { chapterNo: run.chapterNo, context, content: draft.content },
        )
        const style = await this.executeStep<any>(
          run.id,
          QualityStepType.STYLE_REVIEW,
          1,
          { chapterNo: run.chapterNo, context, content: draft.content },
        )
        await this.persistIssues(run, 'CONSISTENCY', consistency.issues)
        await this.persistIssues(run, 'NARRATIVE', narrative.issues)
        await this.persistIssues(run, 'STYLE', style.issues)

        const current = await prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })
        const round = current.revisionRound + 1
        const openIssues = await prisma.qualityIssue.findMany({
          where: { runId: run.id, status: 'OPEN' },
        })
        const revision = await this.executeStep<any>(
          run.id,
          QualityStepType.REVISION,
          round,
          {
            chapterNo: run.chapterNo,
            content: draft.content,
            issues: openIssues,
            consistencyScore: consistency.score,
            narrativeScore: narrative.score,
            styleScore: style.score,
          },
        )
        if (!revision.revisedContent) {
          throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, '定向改写缺少 revisedContent')
        }
        const revisionStep = await prisma.qualityStep.findUniqueOrThrow({
          where: { idempotencyKey: `${run.id}:${QualityStepType.REVISION}:${round}` },
        })
        await prisma.qualityIssue.updateMany({
          where: { runId: run.id, status: 'OPEN' },
          data: { status: 'RESOLVED', fixedByStepId: revisionStep.id },
        })
        const revisedVersion = await chapterVersionService.createVersion({
          projectId: run.projectId,
          chapterId: chapter.id,
          chapterNo: run.chapterNo,
          versionType: 'QUALITY_REVISED',
          title: revision.title || draft.title,
          content: revision.revisedContent,
          changeReason: `Quality pipeline targeted revision round ${round}`,
          source: 'quality_pipeline',
          operationKey: `${run.id}:revision:${round}`,
          qualityRunId: run.id,
        })
        await prisma.novelChapter.update({
          where: {
            projectId_chapterNo: { projectId: run.projectId, chapterNo: run.chapterNo },
          },
          data: {
            title: revision.title || draft.title,
            polishedContent: revision.revisedContent,
            status: 'CHAPTER_POLISHED',
            wordCount: String(revision.revisedContent).replace(/\s+/g, '').length,
          },
        })
        await prisma.qualityRun.update({
          where: { id: run.id },
          data: { revisedVersionId: revisedVersion.id },
        })

        const finalReview = await this.executeStep<any>(
          run.id,
          QualityStepType.FINAL_REVIEW,
          round,
          {
            chapterNo: run.chapterNo,
            context,
            content: revision.revisedContent,
          },
        )
        await this.persistIssues(run, 'FINAL', finalReview.issues)
        const conflicts = await storyCanonService.detectConflicts(
          run.projectId,
          run.chapterNo,
          asFacts(finalReview.proposedFacts || revision.proposedFacts || draft.proposedFacts),
        )
        await this.persistIssues(run, 'CONSISTENCY', conflicts)

        const openHighRiskIssueCount = await prisma.qualityIssue.count({
          where: {
            runId: run.id,
            status: 'OPEN',
            severity: QualityIssueSeverity.HIGH,
          },
        })
        const scores = {
          overallScore: Number(finalReview.overallScore),
          consistencyScore: Number(finalReview.consistencyScore),
          narrativeScore: Number(finalReview.narrativeScore),
          styleScore: Number(finalReview.styleScore),
          openHighRiskIssueCount,
        }
        if (Object.values(scores).some((score) => !Number.isFinite(score))) {
          throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, '最终复检缺少有效评分')
        }
        const evaluated = evaluateQualityGate(scores)
        const gateResult = { ...scores, ...evaluated }
        await prisma.$transaction([
          prisma.qualityRun.update({
            where: { id: run.id },
            data: {
              status: QualityRunStatus.WAITING_AUTHOR,
              currentStep: null,
              gateResult: JSON.stringify(gateResult),
              heartbeatAt: new Date(),
            },
          }),
          prisma.novelProject.update({
            where: { id: run.projectId },
            data: {
              status: 'CHAPTER_POLISHED',
              currentStage: 'CHAPTER_POLISHED',
              lastGeneratedChapterNo: run.chapterNo,
            },
          }),
        ])
        return prisma.qualityRun.findUniqueOrThrow({ where: { id: run.id } })
      } catch (error) {
        const latest = await prisma.qualityRun.findUnique({ where: { id: run.id } })
        if (latest?.status !== QualityRunStatus.CANCELLED) {
          await qualityJobRunner.fail(run.id, error)
        }
        throw error
      }
    })
  }

  private async executeStep<T>(
    runId: string,
    stepType: keyof typeof STEP_CONFIG,
    round: number,
    input: unknown,
  ): Promise<T> {
    const config = STEP_CONFIG[stepType]
    const inputObj = (input || {}) as Record<string, unknown>
    const prompt = promptService.render(config.stage, inputObj)
    const result = await qualityStepExecutor.execute<T>({
      runId,
      stepType,
      role: config.role,
      stage: config.stage,
      round,
      input,
      prompt,
    })
    return result.data
  }

  private async generateChapterCandidate(run: {
    id: string
    chapterNo: number
  }, context: unknown) {
    const brief = await this.executeStep<any>(
      run.id,
      QualityStepType.BRIEF,
      1,
      { chapterNo: run.chapterNo, context },
    )
    return this.executeStep<any>(
      run.id,
      QualityStepType.DRAFT,
      1,
      { chapterNo: run.chapterNo, context, brief },
    )
  }

  private async generateSceneCandidate(run: {
    id: string
    projectId: string
    chapterNo: number
  }) {
    const planResult = await qualityStepExecutor.recordExternal({
      runId: run.id,
      stepType: QualityStepType.SCENE_PLAN,
      role: 'planner',
      stage: 'scene_plan',
      round: 1,
      prompt: JSON.stringify({ chapterNo: run.chapterNo, mode: 'scene' }),
      operation: () => scenePlanner.planChapter({
        projectId: run.projectId,
        chapterNo: run.chapterNo,
      }),
    })
    const plans = Array.isArray(planResult.data)
      ? planResult.data as any[]
      : await prisma.scenePlan.findMany({
          where: { projectId: run.projectId, chapterNo: run.chapterNo },
          orderBy: { sceneNo: 'asc' },
        })
    const validations = []
    for (const plan of plans) {
      const writeResult = await qualityStepExecutor.recordExternal({
        runId: run.id,
        stepType: QualityStepType.SCENE_WRITE,
        role: 'writer',
        stage: 'scene_write',
        round: plan.sceneNo,
        prompt: JSON.stringify({ chapterNo: run.chapterNo, sceneNo: plan.sceneNo }),
        operation: () => sceneWriter.writeScene({
          projectId: run.projectId,
          chapterNo: run.chapterNo,
          scenePlanId: plan.id,
        }),
      })
      const draft = writeResult.data || await prisma.sceneDraft.findFirstOrThrow({
        where: {
          projectId: run.projectId,
          chapterNo: run.chapterNo,
          sceneNo: plan.sceneNo,
        },
        orderBy: { createdAt: 'desc' },
      })
      const validationResult = await qualityStepExecutor.recordExternal({
        runId: run.id,
        stepType: QualityStepType.SCENE_VALIDATE,
        role: 'consistencyReviewer',
        stage: 'scene_validate',
        round: plan.sceneNo,
        prompt: JSON.stringify({ chapterNo: run.chapterNo, sceneNo: plan.sceneNo }),
        operation: () => sceneValidator.validateScene({
          projectId: run.projectId,
          chapterNo: run.chapterNo,
          sceneDraftId: (draft as any).id,
        }),
      })
      validations.push(validationResult.data)
    }
    await qualityStepExecutor.recordExternal({
      runId: run.id,
      stepType: QualityStepType.SCENE_COMPOSE,
      role: 'editor',
      stage: 'scene_compose',
      round: 1,
      prompt: JSON.stringify({ chapterNo: run.chapterNo, sceneCount: plans.length }),
      operation: () => chapterComposer.composeChapter({
        projectId: run.projectId,
        chapterNo: run.chapterNo,
      }),
    })
    const chapter = await prisma.novelChapter.findUniqueOrThrow({
      where: {
        projectId_chapterNo: {
          projectId: run.projectId,
          chapterNo: run.chapterNo,
        },
      },
    })
    return {
      title: chapter.title,
      content: chapter.content,
      proposedFacts: [],
      sceneValidations: validations,
    }
  }

  private async buildInputSnapshot(projectId: string, chapterNo: number) {
    const project = await prisma.novelProject.findUniqueOrThrow({
      where: { id: projectId },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        constraints: { where: { isActive: true } },
        outlines: { where: { chapterNo } },
        chapterSummaries: { orderBy: { chapterNo: 'desc' }, take: 5 },
        storyEvents: { orderBy: { chapterNo: 'desc' }, take: 10 },
        characterStates: { orderBy: { chapterNo: 'desc' }, take: 10 },
        foreshadowingItems: { where: { status: 'OPEN' }, take: 20 },
      },
    })
    return {
      project: {
        id: project.id,
        title: project.title,
        genre: project.genre,
        style: project.style,
        lengthType: project.lengthType,
      },
      selectedConcept: project.concepts.find((item) => item.id === project.selectedConceptId)
        || project.concepts[0],
      worldSetting: project.worldSetting,
      characters: project.characters,
      constraints: project.constraints,
      outline: project.outlines[0],
      acceptedMemory: {
        summaries: project.chapterSummaries,
        events: project.storyEvents,
        characterStates: project.characterStates,
        foreshadowing: project.foreshadowingItems,
      },
    }
  }

  private async persistIssues(run: {
    id: string
    projectId: string
    chapterNo: number
  }, dimension: string, issues: unknown) {
    if (!Array.isArray(issues)) return
    for (const issue of issues as any[]) {
      if (!issue?.message || !issue?.evidence) continue
      const code = issue.code || 'UNCLASSIFIED'
      const exists = await prisma.qualityIssue.findFirst({
        where: {
          runId: run.id,
          dimension,
          code,
          evidence: issue.evidence,
          status: 'OPEN',
        },
      })
      if (exists) continue
      await prisma.qualityIssue.create({
        data: {
          runId: run.id,
          projectId: run.projectId,
          chapterNo: run.chapterNo,
          dimension,
          severity: issue.severity || QualityIssueSeverity.MEDIUM,
          code,
          message: issue.message,
          evidence: issue.evidence,
          canonFactId: issue.canonFactId,
          canonSource: issue.canonSource,
          suggestedFix: issue.suggestedFix,
          status: 'OPEN',
        },
      })
    }
  }
}

export const qualityPipelineService = new QualityPipelineService()
