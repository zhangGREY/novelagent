'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api, apiFetch } from '@/lib/api'
import { parseJson, getErrorMessage } from '@/lib/utils'
import type {
  ChapterDto,
  ProjectWithChaptersDto,
  ChapterVersionEntry,
  ExperienceEvaluation,
  MemoryPipelineResult,
  ScenePlan,
  SceneDraft,
  SceneLoopRun,
  ChapterComposition,
  SceneDetail,
  ReviewData,
  PolishData,
  ChapterReviewState,
  AiGenerationLog,
  BatchGenerateResult,
  NextChapterResult,
  PostProcessResult,
} from '@/lib/api-types'

export function useChapterDetail(projectId: string, chapterNo: number) {
  const [chapter, setChapter] = useState<ChapterDto | null>(null)
  const [project, setProject] = useState<ProjectWithChaptersDto | null>(null)
  const [allChapters, setAllChapters] = useState<ChapterDto[]>([])
  const [versions, setVersions] = useState<ChapterVersionEntry[]>([])
  const [experienceEvaluation, setExperienceEvaluation] = useState<ExperienceEvaluation | null>(null)
  const [scenePlans, setScenePlans] = useState<ScenePlan[]>([])
  const [sceneDrafts, setSceneDrafts] = useState<SceneDraft[]>([])
  const [sceneLoopRuns, setSceneLoopRuns] = useState<SceneLoopRun[]>([])
  const [sceneComposition, setSceneComposition] = useState<ChapterComposition | null>(null)
  const [sceneDetails, setSceneDetails] = useState<Record<number, SceneDetail>>({})
  const [expandedSceneNo, setExpandedSceneNo] = useState<number | null>(null)
  const [reviewData, setReviewData] = useState<ReviewData | null>(null)
  const [polishedReviewData, setPolishedReviewData] = useState<ReviewData | null>(null)
  const [polishData, setPolishData] = useState<PolishData | null>(null)
  const [pipelineResult, setPipelineResult] = useState<MemoryPipelineResult | null>(null)
  const [restoreConfirm, setRestoreConfirm] = useState<string | null>(null)
  const [showVersions, setShowVersions] = useState(false)
  const [viewMode, setViewMode] = useState<'single' | 'compare'>('single')
  const [batchProgress, setBatchProgress] = useState<{ target: number; completed: number; message: string } | null>(null)
  const [batchConfirmCount, setBatchConfirmCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState('')
  const [error, setError] = useState('')
  const [generationMode, setGenerationMode] = useState<{ recommendedMode: 'normal' | 'scene'; label: string; reasons: string[]; chapterNo: number } | null>(null)

  const loadingRef = useRef(false)

  const load = useCallback(async (silent?: boolean) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (!silent) {
      setLoading(true)
      setError('')
    }
    try {
      const [chapterData, logsData, projectData, reviewState, versionsData, evalData, plans, drafts, runs, composition] = await Promise.all([
        apiFetch<ChapterDto>('/projects/' + projectId + '/chapters/' + chapterNo).catch((e) => { throw e }),
        apiFetch<AiGenerationLog[]>('/projects/' + projectId + '/logs').catch(() => [] as AiGenerationLog[]),
        apiFetch<ProjectWithChaptersDto>('/projects/' + projectId).catch((e) => { throw e }),
        api.getChapterReviewState(projectId, chapterNo).catch(() => null),
        api.getChapterVersions(projectId, chapterNo).catch(() => [] as ChapterVersionEntry[]),
        api.getChapterExperienceEvaluation(projectId, chapterNo).catch(() => null as ExperienceEvaluation | null),
        api.getScenePlans(projectId, chapterNo).catch(() => [] as ScenePlan[]),
        api.getSceneDrafts(projectId, chapterNo).catch(() => [] as SceneDraft[]),
        api.getSceneLoopRuns(projectId, chapterNo).catch(() => [] as SceneLoopRun[]),
        api.getSceneComposition(projectId, chapterNo).catch(() => null as ChapterComposition | null),
      ])
      setChapter(chapterData)
      setProject(projectData)
      setAllChapters(projectData?.chapters || [])
      setVersions(versionsData)
      setExperienceEvaluation(evalData)
      setScenePlans(plans)
      setSceneDrafts(drafts)
      setSceneLoopRuns(runs)
      setSceneComposition(composition)

      const logs = logsData || []
      const polishLogs = logs.filter((log) => ['polish', 'polish_v25'].includes(log.stage) && log.parsedResult)
      const currentPolish = polishLogs.map((log) => parseJson(log.parsedResult)).find((data) => { const d = data as Record<string, unknown> | null; return !d?.chapterNo || Number(d.chapterNo) === chapterNo })
      const typedReviewState = reviewState as ChapterReviewState | null
      setReviewData(typedReviewState?.originalReview || null)
      setPolishedReviewData(typedReviewState?.polishedReview || null)
      setPolishData(currentPolish as PolishData || null)
    } catch (e: unknown) {
      if (!silent) setError(getErrorMessage(e, '加载章节失败'))
    } finally {
      loadingRef.current = false
      if (!silent) setLoading(false)
    }
  }, [projectId, chapterNo])

  useEffect(() => { load() }, [load])

  // Load generation mode recommendation when ready for next chapter
  useEffect(() => {
    if (project?.status !== 'READY_FOR_NEXT_CHAPTER') {
      setGenerationMode(null)
      return
    }
    let cancelled = false
    apiFetch<any>('/projects/' + projectId + '/dashboard')
      .then((data) => { if (!cancelled && data?.generationMode) setGenerationMode(data.generationMode) })
      .catch(() => { /* non-critical */ })
    return () => { cancelled = true }
  }, [project?.status, projectId])

  useEffect(() => {
    if (generating !== 'scene-loop' && generating !== 'accept' && generating !== 'accept-original') return
    const interval = setInterval(() => {
      load(true).catch(() => {})
    }, 2000)
    return () => clearInterval(interval)
  }, [generating, load])

  const handleAction = async (action: string) => {
    const chapterStatus = chapter?.status || ''
    // Recover from stuck transient states (e.g. CHAPTER_REVIEWING after process crash)
    if (action === 'recover') {
      setGenerating('recover')
      setError('')
      try {
        const recovery = await api.recoverWorkflowState(projectId)
        await load()
        // After recovery, automatically trigger the next step based on inferred status
        const inferred = (recovery as any)?.inferredStatus || ''
        if (inferred === 'CHAPTER_GENERATED') {
          // Review was interrupted — re-trigger review
          await apiFetch<PostProcessResult>('/projects/' + projectId + '/chapters/' + chapterNo + '/review', { method: 'POST' })
        } else if (inferred === 'CHAPTER_REVIEWED') {
          // Polish was interrupted — re-trigger polish
          await apiFetch<PostProcessResult>('/projects/' + projectId + '/chapters/' + chapterNo + '/polish', { method: 'POST' })
        }
        await load()
      } catch (e: unknown) {
        setError(getErrorMessage(e, '恢复流程失败'))
      } finally {
        setGenerating('')
      }
      return
    }
    const busyStates = ['CHAPTER_REVIEWING', 'CHAPTER_POLISHING', 'CHAPTER_POST_PROCESSING', 'CHAPTER_GENERATING']
    if (busyStates.includes(project?.status || '')) {
      setError('项目正在处理中，请稍候再试。')
      await load()
      return
    }
    if (action === 'review' && chapterStatus === 'CHAPTER_GENERATED' && project?.status === 'FAILED') {
      setGenerating('recover-review')
      setError('')
      try {
        await api.recoverWorkflowState(projectId)
        await apiFetch<PostProcessResult>('/projects/' + projectId + '/chapters/' + chapterNo + '/review', { method: 'POST' })
        await load()
      } catch (e: unknown) {
        setError(getErrorMessage(e, '恢复并自检失败'))
      } finally {
        setGenerating('')
      }
      return
    }
    if (action === 'review' && chapterStatus !== 'CHAPTER_GENERATED' && chapterStatus !== 'CHAPTER_REVIEWED') {
      setError('当前状态不能自检，请回到工作台查看推荐下一步。')
      await load()
      return
    }
    if (action === 'polish' && chapterStatus !== 'CHAPTER_REVIEWED') {
      setError(chapterStatus === 'CHAPTER_POLISHED' ? '本章已经完成润色，请继续接受优化版。' : chapterStatus === 'CHAPTER_POLISHING' ? '润色正在进行中，请稍候。' : '当前状态不能润色，请先完成自检。')
      await load()
      return
    }
    if (action === 'accept' && chapterStatus !== 'CHAPTER_POLISHED') {
      setError(['READY_FOR_NEXT_CHAPTER', 'FINAL'].includes(chapterStatus) ? '本章已经接受完成，可以生成下一章。' : chapterStatus === 'CHAPTER_POLISHING' ? '润色尚未完成，请等待润色结束后再接受。' : '当前状态不能接受，请先完成润色。')
      await load()
      return
    }
    if (action === 'accept-original' && !['CHAPTER_REVIEWED', 'CHAPTER_POLISHED', 'CHAPTER_POLISHING'].includes(chapterStatus)) {
      setError('当前状态不能接受原文，请先生成并自检章节。')
      await load()
      return
    }
    setGenerating(action)
    setError('')
    try {
      const result = await apiFetch<PostProcessResult>('/projects/' + projectId + '/chapters/' + chapterNo + '/' + action, { method: 'POST', timeoutMs: 600_000 })
      if (action === 'accept' && result?.pipelineResult) setPipelineResult(result.pipelineResult)
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '操作失败'))
    } finally {
      setGenerating('')
    }
  }

  const handleReviewPolished = async () => {
    setGenerating('review-polished')
    setError('')
    try {
      const result = await api.reviewPolishedChapter(projectId, chapterNo)
      const typedResult = result as { review?: ReviewData } | null
      setPolishedReviewData(typedResult?.review || null)
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '优化版复检失败'))
    } finally {
      setGenerating('')
    }
  }

  const handleRetryPostProcess = async () => {
    setGenerating('post-process')
    setError('')
    try {
      const result = await api.retryPostProcess(projectId, chapterNo) as PostProcessResult
      if (result?.pipelineResult) setPipelineResult(result.pipelineResult)
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '后处理失败'))
    } finally {
      setGenerating('')
    }
  }

  const handleGenerateNext = async (mode?: 'chapter' | 'scene') => {
    setGenerating('next')
    setError('')
    try {
      const data = await api.generateNextChapter(projectId, mode) as NextChapterResult
      return data.chapterNo
    } catch (e: unknown) {
      setError(getErrorMessage(e, '生成下一章失败'))
      return undefined
    } finally {
      setGenerating('')
    }
  }

  const requestBatchGenerate = (count: number) => {
    setBatchConfirmCount(count)
  }

  const confirmBatchGenerate = async () => {
    const count = batchConfirmCount
    if (!count) return
    setBatchConfirmCount(null)
    setGenerating('batch-' + count)
    setError('')
    setBatchProgress({ target: count, completed: 0, message: '服务端正在按顺序生成、自检、润色并接受章节。' })
    try {
      const generated = await api.batchGenerateChapters(projectId, count as 1 | 3 | 5) as BatchGenerateResult[]
      setBatchProgress({ target: count, completed: generated.length, message: '批量生成完成，已接受 ' + generated.length + ' 章。' })
      if (generated.length > 0) return generated[generated.length - 1].chapterNo
      return undefined
    } catch (e: unknown) {
      setError(getErrorMessage(e, '批量生成失败'))
      return undefined
    } finally {
      setGenerating('')
    }
  }

  const handleExperienceEvaluate = async () => {
    setGenerating('experience')
    setError('')
    try {
      setExperienceEvaluation(await api.evaluateChapterExperience(projectId, chapterNo))
    } catch (e: unknown) {
      setError(getErrorMessage(e, '经验评分失败'))
    } finally {
      setGenerating('')
    }
  }

  const handleSceneLoop = async () => {
    setGenerating('scene-loop')
    setError('')
    try {
      await api.generateSceneLoop(projectId, chapterNo, { forceReplan: scenePlans.length === 0, autoCompose: true })
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '场景级生成失败'))
    } finally {
      setGenerating('')
    }
  }

  const handlePlanScenes = async () => {
    setGenerating('scene-plan')
    setError('')
    try {
      setScenePlans(await api.planScenes(projectId, chapterNo, true))
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '场景规划失败'))
    } finally {
      setGenerating('')
    }
  }

  const loadSceneDetail = async (sceneNo: number) => {
    const detail = await api.getSceneDetail(projectId, chapterNo, sceneNo) as unknown as SceneDetail
    setSceneDetails((prev) => ({ ...prev, [sceneNo]: detail }))
    setExpandedSceneNo(sceneNo)
    return detail
  }

  const handleSceneAction = async (sceneNo: number, action: 'generate' | 'validate' | 'repair') => {
    setGenerating('scene-' + action + '-' + sceneNo)
    setError('')
    try {
      if (action === 'generate') await api.generateScene(projectId, chapterNo, sceneNo)
      if (action === 'validate') await api.validateScene(projectId, chapterNo, sceneNo)
      if (action === 'repair') await api.repairScene(projectId, chapterNo, sceneNo)
      await load()
      await loadSceneDetail(sceneNo)
    } catch (e: unknown) {
      setError(getErrorMessage(e, '场景操作失败'))
    } finally {
      setGenerating('')
    }
  }

  const handleComposeScenes = async () => {
    setGenerating('scene-compose')
    setError('')
    try {
      setSceneComposition(await api.composeScenes(projectId, chapterNo))
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '章节合成失败'))
    } finally {
      setGenerating('')
    }
  }

  const handleRestoreVersion = async (versionId: string) => {
    try {
      await api.restoreChapterVersion(projectId, chapterNo, versionId)
      setRestoreConfirm(null)
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, '恢复版本失败'))
    }
  }

  return {
    chapter, project, allChapters, versions, experienceEvaluation,
    scenePlans, sceneDrafts, sceneLoopRuns, sceneComposition,
    sceneDetails, expandedSceneNo, reviewData, polishedReviewData,
    polishData, pipelineResult, restoreConfirm, showVersions,
    viewMode, batchProgress, batchConfirmCount, loading, generating, error, generationMode,
    setRestoreConfirm, setShowVersions, setViewMode, setExpandedSceneNo,
    setPipelineResult, setBatchConfirmCount, setError, load,
    handleAction, handleReviewPolished, handleRetryPostProcess,
    handleGenerateNext, requestBatchGenerate, confirmBatchGenerate, handleExperienceEvaluate,
    handleSceneLoop, handlePlanScenes, loadSceneDetail,
    handleSceneAction, handleComposeScenes, handleRestoreVersion,
  }
}
