"use client"

import { useCallback, useEffect, useState } from "react"
import type { ReactNode } from "react"
import { useParams, useRouter } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import type { ChapterComposition, ChapterVersionEntry, ExperienceEvaluation, MemoryPipelineResult, SceneDetail, SceneDraft, SceneLoopRun, ScenePlan } from "@/lib/types"

const STATUS_BADGE: Record<string, { label: string; color: string }> = {
  DRAFT: { label: "草稿", color: "bg-slate-600/30 text-slate-300 border-slate-500/30" },
  CHAPTER_GENERATED: { label: "已生成", color: "bg-blue-600/20 text-blue-300 border-blue-500/30" },
  CHAPTER_REVIEWING: { label: "自检中", color: "bg-amber-600/20 text-amber-300 border-amber-500/30" },
  CHAPTER_REVIEWED: { label: "已自检", color: "bg-amber-600/20 text-amber-300 border-amber-500/30" },
  CHAPTER_POLISHING: { label: "润色中", color: "bg-indigo-600/20 text-indigo-300 border-indigo-500/30" },
  CHAPTER_POLISHED: { label: "已润色", color: "bg-indigo-600/20 text-indigo-300 border-indigo-500/30" },
  CHAPTER_POST_PROCESSING: { label: "后处理中", color: "bg-purple-600/20 text-purple-300 border-purple-500/30" },
  CHAPTER_POST_PROCESSING_FAILED: { label: "后处理失败", color: "bg-red-600/20 text-red-300 border-red-500/30" },
  FINAL: { label: "已接受", color: "bg-emerald-600/20 text-emerald-300 border-emerald-500/30" },
  READY_FOR_NEXT_CHAPTER: { label: "已接受", color: "bg-emerald-600/20 text-emerald-300 border-emerald-500/30" },
}

const REVIEW_DIMENSIONS = [
  { key: "characterConsistency", label: "人物一致性" },
  { key: "worldConsistency", label: "世界观一致性" },
  { key: "plotLogic", label: "情节逻辑" },
  { key: "rhythm", label: "节奏" },
  { key: "conflictStrength", label: "冲突强度" },
  { key: "sellingPointScore", label: "卖点" },
  { key: "foreshadowing", label: "伏笔" },
  { key: "endingHook", label: "结尾钩子" },
]

const VERSION_LABELS: Record<string, string> = {
  RAW_GENERATED: "原始生成",
  GENERATED: "原始生成",
  POLISHED: "AI 润色",
  ACCEPTED: "已接受",
  MANUAL_EDIT: "手动编辑",
  REGENERATED: "重新生成",
  RESTORED: "已恢复",
}

function parseJson(raw: any) {
  if (!raw) return null
  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw
  } catch {
    return null
  }
}

function listFrom(value: any): string[] {
  const parsed = parseJson(value)
  if (Array.isArray(parsed)) return parsed.map(String)
  if (Array.isArray(value)) return value.map(String)
  if (typeof value === "string") return value.split("\n").map((item) => item.trim()).filter(Boolean)
  return []
}

function textOf(value: any, fallback = "暂无内容") {
  return typeof value === "string" && value.trim() ? value : fallback
}

export default function ChapterPage() {
  const { id, chapterNo } = useParams<{ id: string; chapterNo: string }>()
  const router = useRouter()
  const no = parseInt(chapterNo, 10)
  const [chapter, setChapter] = useState<any>(null)
  const [project, setProject] = useState<any>(null)
  const [allChapters, setAllChapters] = useState<any[]>([])
  const [versions, setVersions] = useState<ChapterVersionEntry[]>([])
  const [experienceEvaluation, setExperienceEvaluation] = useState<ExperienceEvaluation | null>(null)
  const [scenePlans, setScenePlans] = useState<ScenePlan[]>([])
  const [sceneDrafts, setSceneDrafts] = useState<SceneDraft[]>([])
  const [sceneLoopRuns, setSceneLoopRuns] = useState<SceneLoopRun[]>([])
  const [sceneComposition, setSceneComposition] = useState<ChapterComposition | null>(null)
  const [sceneDetails, setSceneDetails] = useState<Record<number, SceneDetail>>({})
  const [expandedSceneNo, setExpandedSceneNo] = useState<number | null>(null)
  const [reviewData, setReviewData] = useState<any>(null)
  const [polishedReviewData, setPolishedReviewData] = useState<any>(null)
  const [polishData, setPolishData] = useState<any>(null)
  const [pipelineResult, setPipelineResult] = useState<MemoryPipelineResult | null>(null)
  const [restoreConfirm, setRestoreConfirm] = useState<string | null>(null)
  const [showVersions, setShowVersions] = useState(false)
  const [viewMode, setViewMode] = useState<"single" | "compare">("single")
  const [batchProgress, setBatchProgress] = useState<{ target: number; completed: number; message: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState("")
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [chapterData, logsData, projectData, reviewState] = await Promise.all([
        apiFetch<any>("/projects/" + id + "/chapters/" + no),
        apiFetch<any[]>("/projects/" + id + "/logs"),
        apiFetch<any>("/projects/" + id),
        api.getChapterReviewState(id, no).catch(() => null),
      ])
      setChapter(chapterData)
      setProject(projectData)
      setAllChapters(projectData?.chapters || [])
      try { setVersions(await api.getChapterVersions(id, no)) } catch { setVersions([]) }
      try { setExperienceEvaluation(await api.getChapterExperienceEvaluation(id, no)) } catch { setExperienceEvaluation(null) }
      try {
        const [plans, drafts, runs, composition] = await Promise.all([
          api.getScenePlans(id, no),
          api.getSceneDrafts(id, no),
          api.getSceneLoopRuns(id, no),
          api.getSceneComposition(id, no),
        ])
        setScenePlans(plans)
        setSceneDrafts(drafts)
        setSceneLoopRuns(runs)
        setSceneComposition(composition)
      } catch {
        setScenePlans([])
        setSceneDrafts([])
        setSceneLoopRuns([])
        setSceneComposition(null)
      }

      const logs = logsData || []
      const polishLogs = logs.filter((log) => ["polish", "polish_v25"].includes(log.stage) && log.parsedResult)
      const currentPolish = polishLogs.map((log) => parseJson(log.parsedResult)).find((data) => !data?.chapterNo || Number(data.chapterNo) === no)
      setReviewData(reviewState?.originalReview || null)
      setPolishedReviewData(reviewState?.polishedReview || null)
      setPolishData(currentPolish || null)
    } catch (e: any) {
      setError(e.message || "加载章节失败")
    } finally {
      setLoading(false)
    }
  }, [id, no])

  useEffect(() => { load() }, [load])

  const handleAction = async (action: string) => {
    const currentProjectStatus = project?.status || chapter?.status || ""
    if (action === "review" && currentProjectStatus === "FAILED" && chapter?.status === "CHAPTER_GENERATED") {
      setGenerating("recover-review")
      setError("")
      try {
        await api.recoverWorkflowState(id)
        await apiFetch<any>("/projects/" + id + "/chapters/" + no + "/review", { method: "POST" })
        await load()
      } catch (e: any) {
        setError(e.message || "恢复并自检失败")
      } finally {
        setGenerating("")
      }
      return
    }
    if (action === "review" && currentProjectStatus !== "CHAPTER_GENERATED") {
      setError(currentProjectStatus === "CHAPTER_REVIEWED" ? "本章已经完成自检，请继续润色优化。" : "当前状态不能自检，请回到工作台查看推荐下一步。")
      await load()
      return
    }
    if (action === "polish" && !["CHAPTER_REVIEWED", "CHAPTER_POLISHED"].includes(currentProjectStatus)) {
      setError(currentProjectStatus === "CHAPTER_POLISHED" ? "本章已经完成润色，请继续接受优化版。" : "当前状态不能润色，请先完成自检。")
      await load()
      return
    }
    if (action === "accept" && currentProjectStatus !== "CHAPTER_POLISHED") {
      setError(currentProjectStatus === "READY_FOR_NEXT_CHAPTER" ? "本章已经接受完成，可以生成下一章。" : "当前状态不能接受，请先完成润色。")
      await load()
      return
    }
    setGenerating(action)
    setError("")
    try {
      const result = await apiFetch<any>("/projects/" + id + "/chapters/" + no + "/" + action, { method: "POST" })
      if (action === "accept" && result?.pipelineResult) setPipelineResult(result.pipelineResult)
      await load()
    } catch (e: any) {
      setError(e.message || "操作失败")
    } finally {
      setGenerating("")
    }
  }

  const handleReviewPolished = async () => {
    setGenerating("review-polished")
    setError("")
    try {
      const result = await api.reviewPolishedChapter(id, no)
      setPolishedReviewData(result?.review || null)
      await load()
    } catch (e: any) {
      setError(e.message || "优化版复检失败")
    } finally {
      setGenerating("")
    }
  }

  const handleRetryPostProcess = async () => {
    setGenerating("post-process")
    setError("")
    try {
      const result = await api.retryPostProcess(id, no)
      if (result?.pipelineResult) setPipelineResult(result.pipelineResult)
      await load()
    } catch (e: any) {
      setError(e.message || "后处理失败")
    } finally {
      setGenerating("")
    }
  }

  const handleGenerateNext = async () => {
    setGenerating("next")
    setError("")
    try {
      const data = await api.generateNextChapter(id)
      router.push("/projects/" + id + "/chapters/" + data.chapterNo)
    } catch (e: any) {
      setError(e.message || "生成下一章失败")
    } finally {
      setGenerating("")
    }
  }

  const handleBatchGenerate = async (count: number) => {
    if (!confirm("批量生成 " + count + " 章会自动自检、润色并接受每章。是否继续？")) return
    setGenerating("batch-" + count)
    setError("")
    setBatchProgress({ target: count, completed: 0, message: "服务端正在按顺序生成、自检、润色并接受章节。" })
    try {
      const generated = await api.batchGenerateChapters(id, count as 1 | 3 | 5)
      setBatchProgress({ target: count, completed: generated.length, message: "批量生成完成，已接受 " + generated.length + " 章。" })
      if (generated.length > 0) router.push("/projects/" + id + "/chapters/" + generated[generated.length - 1].chapterNo)
    } catch (e: any) {
      setError(e.message || "批量生成失败")
    } finally {
      setGenerating("")
    }
  }

  const handleExperienceEvaluate = async () => {
    setGenerating("experience")
    setError("")
    try {
      setExperienceEvaluation(await api.evaluateChapterExperience(id, no))
    } catch (e: any) {
      setError(e.message || "经验评分失败")
    } finally {
      setGenerating("")
    }
  }

  const handleSceneLoop = async () => {
    setGenerating("scene-loop")
    setError("")
    try {
      await api.generateSceneLoop(id, no, { forceReplan: scenePlans.length === 0, autoCompose: true })
      await load()
    } catch (e: any) {
      setError(e.message || "场景级生成失败")
    } finally {
      setGenerating("")
    }
  }

  const handlePlanScenes = async () => {
    setGenerating("scene-plan")
    setError("")
    try {
      setScenePlans(await api.planScenes(id, no, true))
      await load()
    } catch (e: any) {
      setError(e.message || "场景规划失败")
    } finally {
      setGenerating("")
    }
  }

  const loadSceneDetail = async (sceneNo: number) => {
    const detail = await api.getSceneDetail(id, no, sceneNo) as SceneDetail
    setSceneDetails((prev) => ({ ...prev, [sceneNo]: detail }))
    setExpandedSceneNo(sceneNo)
    return detail
  }

  const handleSceneAction = async (sceneNo: number, action: "generate" | "validate" | "repair") => {
    setGenerating("scene-" + action + "-" + sceneNo)
    setError("")
    try {
      if (action === "generate") await api.generateScene(id, no, sceneNo)
      if (action === "validate") await api.validateScene(id, no, sceneNo)
      if (action === "repair") await api.repairScene(id, no, sceneNo)
      await load()
      await loadSceneDetail(sceneNo)
    } catch (e: any) {
      setError(e.message || "场景操作失败")
    } finally {
      setGenerating("")
    }
  }

  const handleComposeScenes = async () => {
    setGenerating("scene-compose")
    setError("")
    try {
      setSceneComposition(await api.composeScenes(id, no))
      await load()
    } catch (e: any) {
      setError(e.message || "章节合成失败")
    } finally {
      setGenerating("")
    }
  }

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">加载章节中...</div>

  if (!chapter) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 text-slate-400">
      <p>{error || "章节不存在"}</p>
      <button onClick={() => router.push("/projects/" + id + "/outline")} className="text-sm text-indigo-400 hover:text-indigo-300">返回大纲</button>
    </div>
  )

  const status = chapter.status || "DRAFT"
  const workflowStatus = project?.status || status
  const badge = STATUS_BADGE[status] || STATUS_BADGE.DRAFT
  const showRecoverReviewBtn = workflowStatus === "FAILED" && status === "CHAPTER_GENERATED"
  const showReviewBtn = workflowStatus === "CHAPTER_GENERATED"
  const showPolishBtn = workflowStatus === "CHAPTER_REVIEWED" || workflowStatus === "CHAPTER_POLISHED"
  const showAcceptBtn = workflowStatus === "CHAPTER_POLISHED"
  const originalScore = typeof reviewData?.overallScore === "number" ? reviewData.overallScore : null
  const polishedScore = typeof polishedReviewData?.overallScore === "number" ? polishedReviewData.overallScore : null
  const scoreDelta = originalScore !== null && polishedScore !== null ? polishedScore - originalScore : null
  const polishedWorseThanOriginal = scoreDelta !== null && scoreDelta < 0
  const isFinal = status === "FINAL" || workflowStatus === "READY_FOR_NEXT_CHAPTER"
  const canUseOriginalFinal = status === "FINAL" && polishedWorseThanOriginal && Boolean(chapter?.content)
  const isPostProcessing = workflowStatus === "CHAPTER_POST_PROCESSING"
  const isPostProcessFailed = workflowStatus === "CHAPTER_POST_PROCESSING_FAILED"
  const problems = listFrom(reviewData?.problems)
  const suggestions = listFrom(reviewData?.suggestions)
  const improvements = listFrom(polishData?.improvements)

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-5 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => router.push("/projects/" + id)} className="text-sm text-slate-400 hover:text-slate-200">项目工作台</button>
          <span className="text-slate-600">/</span>
          <h1 className="min-w-0 flex-1 text-xl font-semibold">第 {no} 章{chapter.title ? " · " + chapter.title : ""}</h1>
          <a href={api.exportChaptersUrl(id)} download className="rounded-md border border-emerald-500/50 px-3 py-1.5 text-sm text-emerald-100 hover:bg-emerald-500/10">下载章节合集</a>
          <span className={"rounded-full border px-2.5 py-1 text-xs font-medium " + badge.color}>{badge.label}</span>
        </div>

        {error && <div className="rounded-lg border border-red-700/30 bg-red-900/20 p-3 text-sm text-red-300">{error}</div>}

        {allChapters.length > 0 && (
          <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/50 p-3">
            <button onClick={() => no > 1 && router.push("/projects/" + id + "/chapters/" + (no - 1))} disabled={no <= 1}
              className={"rounded-lg px-4 py-2 text-sm transition " + (no > 1 ? "bg-slate-700 text-slate-200 hover:bg-slate-600" : "cursor-not-allowed bg-slate-800 text-slate-600")}>
              上一章
            </button>
            <select value={no} onChange={(e) => router.push("/projects/" + id + "/chapters/" + e.target.value)}
              className="rounded-lg border border-slate-600 bg-slate-700 px-3 py-2 text-sm text-slate-200">
              {allChapters.map((item: any) => <option key={item.chapterNo} value={item.chapterNo}>第 {item.chapterNo} 章</option>)}
            </select>
            <button onClick={() => no < allChapters.length && router.push("/projects/" + id + "/chapters/" + (no + 1))} disabled={no >= allChapters.length}
              className={"rounded-lg px-4 py-2 text-sm transition " + (no < allChapters.length ? "bg-slate-700 text-slate-200 hover:bg-slate-600" : "cursor-not-allowed bg-slate-800 text-slate-600")}>
              下一章
            </button>
          </div>
        )}

        {project?.status === "READY_FOR_NEXT_CHAPTER" && (
          <section className="space-y-3 rounded-lg border border-indigo-700/30 bg-slate-800/50 p-4">
            <h2 className="text-sm font-medium text-indigo-300">继续创作</h2>
            <button onClick={handleGenerateNext} disabled={!!generating} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium transition hover:bg-indigo-500 disabled:bg-slate-600">
              {generating === "next" ? "生成下一章中..." : "生成下一章"}
            </button>
            <div className="grid grid-cols-3 gap-2">
              {[1, 3, 5].map((count) => (
                <button key={count} onClick={() => handleBatchGenerate(count)} disabled={!!generating} className="rounded-lg bg-purple-600 py-2 text-sm font-medium transition hover:bg-purple-500 disabled:bg-slate-600">
                  {generating === "batch-" + count ? "生成中..." : "连续 " + count + " 章"}
                </button>
              ))}
            </div>
            {batchProgress && (
              <div className="rounded-lg border border-purple-700/30 bg-purple-900/20 p-3 text-sm text-purple-100">
                <div className="mb-2 flex items-center justify-between">
                  <span>{batchProgress.message}</span>
                  <span>{batchProgress.completed}/{batchProgress.target}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-700">
                  <div className="h-full bg-purple-500" style={{ width: Math.round((batchProgress.completed / batchProgress.target) * 100) + "%" }} />
                </div>
              </div>
            )}
          </section>
        )}

        {isPostProcessing && (
          <div className="rounded-lg border border-purple-700/30 bg-purple-900/20 p-4 text-center text-sm text-purple-300">
            正在处理章节摘要、事件、人物状态、伏笔、时间态和版本记录...
          </div>
        )}

        {isPostProcessFailed && (
          <div className="space-y-3 rounded-lg border border-red-700/30 bg-red-900/20 p-4">
            <p className="text-sm text-red-300">后处理失败。章节正文已保留，但记忆数据没有完整写入，可以重试后处理。</p>
            <button onClick={handleRetryPostProcess} disabled={!!generating} className="w-full rounded-lg bg-red-600 py-2 text-sm font-medium transition hover:bg-red-500 disabled:bg-slate-600">
              {generating === "post-process" ? "重试中..." : "重试后处理"}
            </button>
          </div>
        )}

        {(reviewData || chapter.polishedContent) && (
          <section className="space-y-4 rounded-lg border border-slate-700 bg-slate-800/50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">质量评分对比</h2>
                <p className="mt-1 text-sm text-slate-400">原文自检只对应生成后的正文；优化版复检只对应润色后的正文。</p>
              </div>
              {chapter.polishedContent && (
                <button onClick={handleReviewPolished} disabled={!!generating} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium transition hover:bg-emerald-500 disabled:bg-slate-600">
                  {generating === "review-polished" ? "复检中..." : "复检优化版"}
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-700/50 p-3">
                <div className="text-xs text-slate-400">原文自检分</div>
                <div className="mt-1 text-2xl font-semibold text-amber-300">{originalScore ?? "未自检"}</div>
                <div className="mt-1 text-xs text-slate-500">润色前质量</div>
              </div>
              <div className="rounded-lg bg-slate-700/50 p-3">
                <div className="text-xs text-slate-400">优化版复检分</div>
                <div className="mt-1 text-2xl font-semibold text-emerald-300">{polishedScore ?? (chapter.polishedContent ? "未复检" : "无优化版")}</div>
                <div className="mt-1 text-xs text-slate-500">润色后质量</div>
              </div>
              <div className="rounded-lg bg-slate-700/50 p-3">
                <div className="text-xs text-slate-400">分数变化</div>
                <div className={"mt-1 text-2xl font-semibold " + (scoreDelta === null ? "text-slate-300" : scoreDelta >= 0 ? "text-emerald-300" : "text-red-300")}>{scoreDelta === null ? "待复检" : (scoreDelta > 0 ? "+" : "") + scoreDelta}</div>
                <div className="mt-1 text-xs text-slate-500">用于判断是否采纳优化版</div>
              </div>
            </div>
            {polishedWorseThanOriginal && <div className="rounded-lg border border-red-700/30 bg-red-900/20 p-3 text-sm text-red-100">优化版复检分低于原文自检分，建议采纳原文或重新润色后再复检。</div>}
          </section>
        )}

        {reviewData && (
          <section className="space-y-4 rounded-lg border border-slate-700 bg-slate-800/50 p-5">
            <h2 className="text-lg font-semibold text-amber-300">自检结果{reviewData.overallScore ? " " + reviewData.overallScore + "/100" : ""}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {REVIEW_DIMENSIONS.map((dim) => {
                const value = reviewData.checks?.[dim.key] || reviewData[dim.key]
                const score = typeof value === "object" ? value.score : value
                return (
                  <div key={dim.key} className="rounded-lg bg-slate-700/50 p-3">
                    <div className="mb-1 text-xs text-slate-400">{dim.label}</div>
                    <div className="text-lg font-semibold text-amber-300">{score || "-"}</div>
                    {typeof value === "object" && value.problem && <div className="mt-1 text-xs text-slate-500">{value.problem}</div>}
                    {typeof value === "object" && value.suggestion && <div className="mt-1 text-xs text-emerald-300">{value.suggestion}</div>}
                  </div>
                )
              })}
            </div>
            {problems.length > 0 && <ListBlock title="问题列表" color="text-red-300" items={problems} />}
            {suggestions.length > 0 && <ListBlock title="优化建议" color="text-emerald-300" items={suggestions} />}
          </section>
        )}

        {experienceEvaluation && (
          <section className="space-y-4 rounded-lg border border-slate-700 bg-slate-800/50 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-indigo-300">经验评分 {experienceEvaluation.overallScore}/100</h2>
              <span className="text-xs text-slate-500">V2.5</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ["爽点", experienceEvaluation.coolPointScore],
                ["冲突", experienceEvaluation.conflictScore],
                ["节奏", experienceEvaluation.rhythmScore],
                ["钩子", experienceEvaluation.hookScore],
                ["人物", experienceEvaluation.characterScore],
                ["商业性", experienceEvaluation.commercialScore],
              ].map(([label, score]) => (
                <div key={label as string} className="rounded-lg bg-slate-700/50 p-3">
                  <div className="mb-1 text-xs text-slate-400">{label}</div>
                  <div className="text-lg font-semibold text-slate-100">{score || "-"}</div>
                </div>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ListBlock title="经验问题" color="text-red-300" items={listFrom(experienceEvaluation.problems)} />
              <ListBlock title="改进建议" color="text-emerald-300" items={listFrom(experienceEvaluation.suggestions)} />
            </div>
          </section>
        )}

        <section className="space-y-4 rounded-lg border border-slate-700 bg-slate-800/50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-cyan-300">V3.0 场景级生成</h2>
              <p className="mt-1 text-xs text-slate-400">先规划场景，再逐场景生成、校验、修复、提取状态补丁，最后合成为完整章节。合成后继续执行自检、润色和接受。</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={handlePlanScenes} disabled={!!generating} className="rounded-lg bg-slate-700 px-3 py-2 text-sm transition hover:bg-slate-600 disabled:bg-slate-700">
                {generating === "scene-plan" ? "规划中..." : "重新规划"}
              </button>
              <button onClick={handleSceneLoop} disabled={!!generating} className="rounded-lg bg-cyan-600 px-3 py-2 text-sm font-medium transition hover:bg-cyan-500 disabled:bg-slate-600">
                {generating === "scene-loop" ? "场景循环中..." : "场景级生成"}
              </button>
              <button onClick={handleComposeScenes} disabled={!!generating || sceneDrafts.length === 0} className="rounded-lg bg-slate-700 px-3 py-2 text-sm transition hover:bg-slate-600 disabled:bg-slate-700 disabled:text-slate-500">
                {generating === "scene-compose" ? "合成中..." : "合成章节"}
              </button>
            </div>
          </div>

          {sceneLoopRuns[0] && (
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              <div className="rounded-lg bg-slate-700/50 p-2">状态：{sceneLoopRuns[0].status}</div>
              <div className="rounded-lg bg-slate-700/50 p-2">场景：{sceneLoopRuns[0].completedScenes}/{sceneLoopRuns[0].totalScenes}</div>
              <div className="rounded-lg bg-slate-700/50 p-2">修复：{sceneLoopRuns[0].repairedScenes}</div>
              <div className="rounded-lg bg-slate-700/50 p-2">失败：{sceneLoopRuns[0].failedScenes}</div>
              <div className="rounded-lg bg-slate-700/50 p-2">合成：{sceneComposition ? "已完成" : "未完成"}</div>
            </div>
          )}

          {scenePlans.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 py-4 text-center text-sm text-slate-500">暂无场景计划。点击“场景级生成”会自动规划并生成本章。</div>
          ) : (
            <div className="space-y-3">
              {scenePlans.map((plan) => {
                const draft = sceneDrafts.find((item) => item.sceneNo === plan.sceneNo)
                const detail = sceneDetails[plan.sceneNo]
                const latestValidation = detail?.validations?.[0]
                const latestRepair = detail?.repairs?.[0]
                const latestPatch = detail?.patches?.[0]
                const isExpanded = expandedSceneNo === plan.sceneNo
                return (
                  <div key={plan.id} className="space-y-2 rounded-lg border border-slate-700 bg-slate-900/40 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs text-cyan-300">场景 {plan.sceneNo} · {plan.sceneType}</span>
                        <h3 className="font-medium text-slate-100">{plan.sceneTitle}</h3>
                      </div>
                      <span className="rounded bg-slate-700 px-2 py-1 text-xs text-slate-300">{plan.status}</span>
                    </div>
                    <p className="text-sm text-slate-400">{plan.sceneGoal}</p>
                    <div className="grid gap-2 text-xs text-slate-500 sm:grid-cols-3">
                      <span>地点：{plan.location || "未指定"}</span>
                      <span>张力目标：{plan.tensionTarget}</span>
                      <span>爽点目标：{plan.coolPointTarget}</span>
                    </div>
                    {draft && <p className="line-clamp-3 whitespace-pre-wrap text-sm text-slate-300">{draft.content}</p>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button onClick={() => handleSceneAction(plan.sceneNo, "generate")} disabled={!!generating} className="rounded bg-slate-700 px-2.5 py-1.5 text-xs hover:bg-slate-600 disabled:bg-slate-700">
                        {generating === "scene-generate-" + plan.sceneNo ? "生成中..." : draft ? "重新生成场景" : "生成场景"}
                      </button>
                      <button onClick={() => handleSceneAction(plan.sceneNo, "validate")} disabled={!!generating || !draft} className="rounded bg-amber-700 px-2.5 py-1.5 text-xs hover:bg-amber-600 disabled:bg-slate-700 disabled:text-slate-500">
                        {generating === "scene-validate-" + plan.sceneNo ? "校验中..." : "校验"}
                      </button>
                      <button onClick={() => handleSceneAction(plan.sceneNo, "repair")} disabled={!!generating || !latestValidation} className="rounded bg-indigo-700 px-2.5 py-1.5 text-xs hover:bg-indigo-600 disabled:bg-slate-700 disabled:text-slate-500">
                        {generating === "scene-repair-" + plan.sceneNo ? "修复中..." : "修复"}
                      </button>
                      <button onClick={() => isExpanded ? setExpandedSceneNo(null) : loadSceneDetail(plan.sceneNo)} className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700">
                        {isExpanded ? "收起详情" : "展开详情"}
                      </button>
                    </div>
                    {isExpanded && (
                      <div className="grid gap-3 pt-2 lg:grid-cols-2">
                        <SceneDetailBlock title="校验结果" empty="暂无校验结果">
                          {latestValidation && (
                            <div className="space-y-2">
                              <div className="flex flex-wrap gap-2 text-xs">
                                <span className="rounded bg-amber-900/40 px-2 py-1 text-amber-200">总分 {latestValidation.overallScore}</span>
                                <span className={latestValidation.needsRepair ? "rounded bg-red-900/40 px-2 py-1 text-red-200" : "rounded bg-emerald-900/40 px-2 py-1 text-emerald-200"}>
                                  {latestValidation.needsRepair ? "需要修复" : "通过"}
                                </span>
                                <span className="rounded bg-slate-700 px-2 py-1 text-slate-300">目标{latestValidation.goalAchieved ? "达成" : "未达成"}</span>
                              </div>
                              <JsonPreview value={{ problems: parseJson(latestValidation.problems), suggestions: parseJson(latestValidation.suggestions), repairInstructions: latestValidation.repairInstructions }} />
                            </div>
                          )}
                        </SceneDetailBlock>
                        <SceneDetailBlock title="状态补丁" empty="暂无状态补丁">
                          {latestPatch && <JsonPreview value={{ appliedToLiveState: latestPatch.appliedToLiveState, characterChanges: parseJson(latestPatch.characterChanges), conflictChanges: parseJson(latestPatch.conflictChanges), foreshadowingChanges: parseJson(latestPatch.foreshadowingChanges), eventCandidates: parseJson(latestPatch.eventCandidates) }} />}
                        </SceneDetailBlock>
                        <SceneDetailBlock title="修复对比" empty="暂无修复记录">
                          {latestRepair && (
                            <div className="grid gap-2 md:grid-cols-2">
                              <div>
                                <div className="mb-1 text-xs text-slate-500">修复前</div>
                                <p className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-slate-950/50 p-2 text-xs text-slate-400">{latestRepair.beforeContent}</p>
                              </div>
                              <div>
                                <div className="mb-1 text-xs text-slate-500">修复后</div>
                                <p className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-emerald-950/20 p-2 text-xs text-slate-300">{latestRepair.afterContent}</p>
                              </div>
                            </div>
                          )}
                        </SceneDetailBlock>
                        <SceneDetailBlock title="场景正文" empty="暂无场景正文">
                          {(detail?.draft || draft) && <p className="max-h-64 overflow-auto whitespace-pre-wrap text-xs text-slate-300">{(detail?.draft || draft)?.content}</p>}
                        </SceneDetailBlock>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {sceneComposition && (
            <div className="rounded-lg border border-cyan-700/30 bg-cyan-900/20 p-3">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium text-cyan-200">章节合成结果</h3>
                <span className="text-xs text-slate-500">{sceneComposition.wordCount} 字</span>
              </div>
              <p className="line-clamp-5 whitespace-pre-wrap text-sm text-slate-300">{sceneComposition.composedContent}</p>
            </div>
          )}
        </section>

        {viewMode === "single" ? (
          <div className="space-y-4">
            <ContentBlock title="正文" content={chapter.content} />
            {chapter.polishedContent && <ContentBlock title="优化版" content={chapter.polishedContent} tone="emerald" />}
            {improvements.length > 0 && <ListBlock title="润色改进点" color="text-emerald-300" items={improvements} />}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <ContentBlock title="原文" content={chapter.content} compact />
            <ContentBlock title="优化版" content={chapter.polishedContent || "暂无优化版"} tone="emerald" compact />
          </div>
        )}

        {chapter.polishedContent && (
          <div className="flex justify-center gap-2">
            <button onClick={() => setViewMode("single")} className={"rounded-lg px-4 py-1.5 text-sm transition " + (viewMode === "single" ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}>单页视图</button>
            <button onClick={() => setViewMode("compare")} className={"rounded-lg px-4 py-1.5 text-sm transition " + (viewMode === "compare" ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}>对比视图</button>
          </div>
        )}

        <section className="space-y-3 rounded-lg border border-slate-700 bg-slate-800/50 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-300">版本历史 ({versions.length})</h2>
            <button onClick={() => setShowVersions(!showVersions)} className="text-xs text-indigo-400 hover:text-indigo-300">{showVersions ? "收起" : "展开"}</button>
          </div>
          {showVersions && versions.length === 0 && <p className="py-2 text-center text-xs text-slate-500">暂无版本记录</p>}
          {showVersions && versions.length > 0 && (
            <div className="space-y-2">
              {versions.map((version) => (
                <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-700/50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-indigo-900/50 px-1.5 py-0.5 text-xs text-indigo-300">v{version.versionNo}</span>
                    <span className="rounded bg-slate-600/50 px-1.5 py-0.5 text-xs text-slate-300">{VERSION_LABELS[version.versionType] || version.versionType}</span>
                    <span className="text-xs text-slate-400">{version.changeReason || "无说明"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">{new Date(version.createdAt).toLocaleString()}</span>
                    {version.versionType !== "ACCEPTED" && version.versionType !== "RESTORED" && restoreConfirm !== version.id && (
                      <button onClick={() => setRestoreConfirm(version.id)} className="text-xs text-amber-400 hover:text-amber-300">恢复</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {restoreConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="mx-4 max-w-md rounded-lg border border-slate-600 bg-slate-800 p-6">
              <h2 className="mb-3 text-lg font-semibold">确认恢复版本</h2>
              <p className="mb-4 text-sm text-slate-400">恢复会更新章节正文，并写入一条 RESTORED 版本记录。</p>
              <div className="flex gap-3">
                <button onClick={async () => { try { await api.restoreChapterVersion(id, no, restoreConfirm); setRestoreConfirm(null); await load() } catch (e: any) { setError(e.message) } }} className="flex-1 rounded-lg bg-amber-600 py-2 text-sm font-medium transition hover:bg-amber-500">确认恢复</button>
                <button onClick={() => setRestoreConfirm(null)} className="flex-1 rounded-lg bg-slate-700 py-2 text-sm font-medium transition hover:bg-slate-600">取消</button>
              </div>
            </div>
          </div>
        )}

        {pipelineResult && (
          <section className="space-y-2 rounded-lg border border-emerald-700/30 bg-emerald-900/20 p-4">
            <h2 className="text-sm font-medium text-emerald-300">后处理执行结果</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <ResultItem ok={pipelineResult.chapterVersionCreated} label="章节版本" />
              <ResultItem ok={pipelineResult.temporalStateUpdated} label="时间态" />
              <div className="text-slate-300">事件记录：{pipelineResult.eventLogCount} 条</div>
              <div className="text-slate-300">人物状态：{pipelineResult.characterStateCount} 条</div>
              <div className="text-slate-300">伏笔：{pipelineResult.foreshadowingCount} 条</div>
              <ResultItem ok={pipelineResult.snapshotCreated} label="快照" />
              <ResultItem ok={pipelineResult.liveStateCacheUpdated} label="实时缓存" />
              {pipelineResult.errors.length > 0 && <div className="col-span-2 text-red-400">错误：{pipelineResult.errors.join("; ")}</div>}
            </div>
            <button onClick={() => setPipelineResult(null)} className="text-xs text-slate-500 hover:text-slate-400">关闭</button>
          </section>
        )}

        <div className="space-y-2">
          {showRecoverReviewBtn && <button onClick={() => handleAction("review")} disabled={!!generating} className="w-full rounded-lg bg-amber-600 py-3 font-medium transition hover:bg-amber-500 disabled:bg-slate-600">{generating === "recover-review" ? "恢复并自检中..." : "恢复流程并自检本章"}</button>}
          {showReviewBtn && <button onClick={() => handleAction("review")} disabled={!!generating} className="w-full rounded-lg bg-amber-600 py-3 font-medium transition hover:bg-amber-500 disabled:bg-slate-600">{generating === "review" ? "自检中..." : "自检本章"}</button>}
          {showPolishBtn && <button onClick={() => handleAction("polish")} disabled={!!generating} className="w-full rounded-lg bg-indigo-600 py-3 font-medium transition hover:bg-indigo-500 disabled:bg-slate-600">{generating === "polish" ? "润色中..." : "润色优化"}</button>}
          {showAcceptBtn && <button onClick={() => handleAction("accept")} disabled={!!generating} className="w-full rounded-lg bg-emerald-600 py-3 font-medium transition hover:bg-emerald-500 disabled:bg-slate-600">{generating === "accept" ? "接受中..." : "接受优化版"}</button>}
          {chapter.content && <button onClick={handleExperienceEvaluate} disabled={!!generating} className="w-full rounded-lg bg-slate-700 py-3 font-medium transition hover:bg-slate-600 disabled:bg-slate-700">{generating === "experience" ? "经验评分中..." : "生成 V2.5 经验评分"}</button>}
          {canUseOriginalFinal && (
            <div className="rounded-lg border border-amber-700/30 bg-amber-900/20 p-4 space-y-3">
              <p className="text-sm text-amber-100">优化版复检分低于原文自检分，建议改用原文作为最终稿，或重新润色后再评估。</p>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => handleAction("use-original-final")} disabled={!!generating} className="rounded-lg bg-emerald-700 py-2.5 text-sm font-medium transition hover:bg-emerald-600 disabled:bg-slate-600">
                  {generating === "use-original-final" ? "切换中..." : "改用原文最终稿"}
                </button>
                <button onClick={() => handleAction("repolish-historical")} disabled={!!generating} className="rounded-lg bg-indigo-600 py-2.5 text-sm font-medium transition hover:bg-indigo-500 disabled:bg-slate-600">
                  {generating === "repolish-historical" ? "润色中..." : "重新润色"}
                </button>
              </div>
            </div>
          )}
{isFinal && !isPostProcessing && !isPostProcessFailed && <div className="py-3 text-center font-medium text-emerald-400">章节已完成</div>}
        </div>
      </div>
    </main>
  )
}

function ContentBlock({ title, content, tone, compact }: { title: string; content: string; tone?: "emerald"; compact?: boolean }) {
  return (
    <section className={(tone === "emerald" ? "bg-emerald-900/20 border-emerald-700/30" : "bg-slate-800/50 border-slate-700") + " rounded-lg border p-5"}>
      <h2 className={(tone === "emerald" ? "text-emerald-300" : "text-indigo-300") + " mb-3 text-lg font-semibold"}>{title}</h2>
      <div className={"whitespace-pre-wrap text-sm leading-relaxed text-slate-300 " + (compact ? "max-h-[70vh] overflow-y-auto" : "")}>{textOf(content)}</div>
    </section>
  )
}

function ListBlock({ title, color, items }: { title: string; color: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className={"mb-2 text-sm font-medium " + color}>{title}</h3>
      <ul className="list-inside list-disc space-y-1 text-sm text-slate-400">
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </div>
  )
}

function ResultItem({ ok, label }: { ok: boolean; label: string }) {
  return <div className={ok ? "text-emerald-400" : "text-slate-500"}>{label}：{ok ? "成功" : "未更新"}</div>
}

function SceneDetailBlock({ title, empty, children }: { title: string; empty: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
      <h4 className="mb-2 text-xs font-medium text-slate-300">{title}</h4>
      {children || <p className="text-xs text-slate-500">{empty}</p>}
    </div>
  )
}

function JsonPreview({ value }: { value: any }) {
  return <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-slate-950/50 p-2 text-xs text-slate-400">{JSON.stringify(value, null, 2)}</pre>
}
