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
  FINAL: { label: "已完成", color: "bg-emerald-600/20 text-emerald-300 border-emerald-500/30" },
  READY_FOR_NEXT_CHAPTER: { label: "已完成", color: "bg-emerald-600/20 text-emerald-300 border-emerald-500/30" },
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
  if (Array.isArray(parsed)) return parsed
  if (Array.isArray(value)) return value
  if (typeof value === "string") return value.split("\n").map((item) => item.trim()).filter(Boolean)
  return []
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
      const [chapterData, logsData, projectData] = await Promise.all([
        apiFetch<any>("/projects/" + id + "/chapters/" + no),
        apiFetch<any[]>("/projects/" + id + "/logs"),
        apiFetch<any>("/projects/" + id),
      ])
      setChapter(chapterData)
      setProject(projectData)
      setAllChapters(projectData?.chapters || [])
      try {
        setVersions(await api.getChapterVersions(id, no))
      } catch {
        setVersions([])
      }
      try {
        setExperienceEvaluation(await api.getChapterExperienceEvaluation(id, no))
      } catch {
        setExperienceEvaluation(null)
      }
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
      const reviewLogs = logs.filter((log) => ["review", "review_v25"].includes(log.stage) && log.parsedResult)
      const polishLogs = logs.filter((log) => ["polish", "polish_v25"].includes(log.stage) && log.parsedResult)
      setReviewData(reviewLogs.length ? parseJson(reviewLogs[reviewLogs.length - 1].parsedResult) : null)
      setPolishData(polishLogs.length ? parseJson(polishLogs[polishLogs.length - 1].parsedResult) : null)
    } catch (e: any) {
      setError(e.message || "加载章节失败")
    } finally {
      setLoading(false)
    }
  }, [id, no])

  useEffect(() => { load() }, [load])

  const handleAction = async (action: string) => {
    const currentProjectStatus = project?.status || chapter?.status || ""
    if (action === "review" && currentProjectStatus !== "CHAPTER_GENERATED") {
      setError(currentProjectStatus === "CHAPTER_REVIEWED" ? "本章已经完成自检，请继续点击“润色优化”。" : "当前状态不能自检，请回到工作台查看推荐下一步。")
      await load()
      return
    }
    if (action === "polish" && currentProjectStatus !== "CHAPTER_REVIEWED") {
      setError(currentProjectStatus === "CHAPTER_POLISHED" ? "本章已经完成润色，请继续点击“接受优化版”。" : "当前状态不能润色，请回到工作台查看推荐下一步。")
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

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

  if (!chapter) return (
    <div className="flex flex-col items-center justify-center min-h-screen text-slate-400 gap-3">
      <p>{error || "章节不存在"}</p>
      <button onClick={() => router.push("/projects/" + id + "/outline")} className="text-sm text-indigo-400 hover:text-indigo-300">返回大纲</button>
    </div>
  )

  const status = chapter.status || "DRAFT"
  const workflowStatus = project?.status || status
  const badge = STATUS_BADGE[status] || STATUS_BADGE.DRAFT
  const showReviewBtn = workflowStatus === "CHAPTER_GENERATED"
  const showPolishBtn = workflowStatus === "CHAPTER_REVIEWED"
  const showAcceptBtn = workflowStatus === "CHAPTER_POLISHED"
  const isFinal = status === "FINAL" || workflowStatus === "READY_FOR_NEXT_CHAPTER"
  const isPostProcessing = workflowStatus === "CHAPTER_POST_PROCESSING"
  const isPostProcessFailed = workflowStatus === "CHAPTER_POST_PROCESSING_FAILED"
  const problems = listFrom(reviewData?.problems)
  const suggestions = listFrom(reviewData?.suggestions)
  const improvements = listFrom(polishData?.improvements)

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => router.push("/projects/" + id)} className="text-sm text-slate-400 hover:text-slate-200">项目工作台</button>
        <span className="text-slate-600">/</span>
        <h1 className="text-xl font-bold flex-1">第 {no} 章{chapter.title ? " " + chapter.title : ""}</h1>
        <span className={"px-2.5 py-1 rounded-full text-xs font-medium border " + badge.color}>{badge.label}</span>
      </div>

      {error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-sm text-red-300">{error}</div>}

      {allChapters.length > 0 && (
        <div className="flex items-center justify-between bg-slate-800/50 rounded-lg p-3 border border-slate-700">
          <button onClick={() => no > 1 && router.push("/projects/" + id + "/chapters/" + (no - 1))} disabled={no <= 1}
            className={"px-4 py-2 rounded-lg text-sm transition " + (no > 1 ? "bg-slate-700 hover:bg-slate-600 text-slate-200" : "bg-slate-800 text-slate-600 cursor-not-allowed")}>
            上一章
          </button>
          <select value={no} onChange={(e) => router.push("/projects/" + id + "/chapters/" + e.target.value)}
            className="bg-slate-700 text-sm text-slate-200 rounded-lg px-3 py-2 border border-slate-600">
            {allChapters.map((item: any) => <option key={item.chapterNo} value={item.chapterNo}>第 {item.chapterNo} 章</option>)}
          </select>
          <button onClick={() => no < allChapters.length && router.push("/projects/" + id + "/chapters/" + (no + 1))} disabled={no >= allChapters.length}
            className={"px-4 py-2 rounded-lg text-sm transition " + (no < allChapters.length ? "bg-slate-700 hover:bg-slate-600 text-slate-200" : "bg-slate-800 text-slate-600 cursor-not-allowed")}>
            下一章
          </button>
        </div>
      )}

      {project?.status === "READY_FOR_NEXT_CHAPTER" && (
        <section className="space-y-3 bg-slate-800/50 rounded-lg p-4 border border-indigo-700/30">
          <h2 className="text-sm font-medium text-indigo-300">继续创作</h2>
          <button onClick={handleGenerateNext} disabled={!!generating} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">
            {generating === "next" ? "生成下一章中..." : "生成下一章"}
          </button>
          <div className="grid grid-cols-3 gap-2">
            {[1, 3, 5].map((count) => (
              <button key={count} onClick={() => handleBatchGenerate(count)} disabled={!!generating} className="py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">
                {generating === "batch-" + count ? "生成中..." : "连续 " + count + " 章"}
              </button>
            ))}
          </div>
          {batchProgress && (
            <div className="rounded-lg border border-purple-700/30 bg-purple-900/20 p-3 text-sm text-purple-100">
              <div className="flex items-center justify-between mb-2">
                <span>{batchProgress.message}</span>
                <span>{batchProgress.completed}/{batchProgress.target}</span>
              </div>
              <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-purple-500" style={{ width: Math.round((batchProgress.completed / batchProgress.target) * 100) + "%" }} />
              </div>
            </div>
          )}
        </section>
      )}

      {isPostProcessing && (
        <div className="bg-purple-900/20 border border-purple-700/30 rounded-lg p-4 text-center text-purple-300 text-sm">
          正在处理章节摘要、事件、人物状态、伏笔、时间态和版本记录...
        </div>
      )}

      {isPostProcessFailed && (
        <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-4 space-y-3">
          <p className="text-red-300 text-sm">后处理失败，章节正文已保留，但记忆数据没有完整写入。可以重试后处理。</p>
          <button onClick={handleRetryPostProcess} disabled={!!generating} className="w-full py-2 bg-red-600 hover:bg-red-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">
            {generating === "post-process" ? "重试中..." : "重试后处理"}
          </button>
        </div>
      )}

      {reviewData && (
        <section className="bg-slate-800/50 rounded-lg p-5 border border-slate-700 space-y-4">
          <h2 className="text-lg font-semibold text-amber-300">自检结果{reviewData.overallScore ? " " + reviewData.overallScore + "/100" : ""}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {REVIEW_DIMENSIONS.map((dim) => {
              const val = reviewData.checks?.[dim.key] || reviewData[dim.key]
              const score = typeof val === "object" ? val.score : val
              return (
                <div key={dim.key} className="bg-slate-700/50 rounded-lg p-3">
                  <div className="text-xs text-slate-400 mb-1">{dim.label}</div>
                  <div className="text-lg font-semibold text-amber-300">{score || "-"}</div>
                  {typeof val === "object" && val.problem && <div className="text-xs text-slate-500 mt-1">{val.problem}</div>}
                </div>
              )
            })}
          </div>
          {problems.length > 0 && <ListBlock title="问题列表" color="text-red-300" items={problems} />}
          {suggestions.length > 0 && <ListBlock title="优化建议" color="text-emerald-300" items={suggestions} />}
        </section>
      )}

      {experienceEvaluation && (
        <section className="bg-slate-800/50 rounded-lg p-5 border border-slate-700 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-indigo-300">经验评分 {experienceEvaluation.overallScore}/100</h2>
            <span className="text-xs text-slate-500">V2.5</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ["爽点", experienceEvaluation.coolPointScore],
              ["冲突", experienceEvaluation.conflictScore],
              ["节奏", experienceEvaluation.rhythmScore],
              ["钩子", experienceEvaluation.hookScore],
              ["人物", experienceEvaluation.characterScore],
              ["商业性", experienceEvaluation.commercialScore],
            ].map(([label, score]) => (
              <div key={label as string} className="bg-slate-700/50 rounded-lg p-3">
                <div className="text-xs text-slate-400 mb-1">{label}</div>
                <div className="text-lg font-semibold text-slate-100">{score || "-"}</div>
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <ListBlock title="经验问题" color="text-red-300" items={listFrom(experienceEvaluation.problems)} />
            <ListBlock title="改进建议" color="text-emerald-300" items={listFrom(experienceEvaluation.suggestions)} />
          </div>
        </section>
      )}

      <section className="bg-slate-800/50 rounded-lg p-5 border border-slate-700 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-cyan-300">V3.0 场景级生成</h2>
            <p className="text-xs text-slate-400 mt-1">先规划场景，再逐场景生成、校验、修复、提取状态补丁，最后合成为完整章节。合成后继续执行自检、润色和接受，记忆流水线会在接受后写入。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={handlePlanScenes} disabled={!!generating} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 rounded-lg text-sm transition">
              {generating === "scene-plan" ? "规划中..." : "重新规划"}
            </button>
            <button onClick={handleSceneLoop} disabled={!!generating} className="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">
              {generating === "scene-loop" ? "场景循环中..." : "场景级生成"}
            </button>
            <button onClick={handleComposeScenes} disabled={!!generating || sceneDrafts.length === 0} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg text-sm transition">
              {generating === "scene-compose" ? "合成中..." : "合成章节"}
            </button>
          </div>
        </div>

        {sceneLoopRuns[0] && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="bg-slate-700/50 rounded-lg p-2">状态：{sceneLoopRuns[0].status}</div>
            <div className="bg-slate-700/50 rounded-lg p-2">场景：{sceneLoopRuns[0].completedScenes}/{sceneLoopRuns[0].totalScenes}</div>
            <div className="bg-slate-700/50 rounded-lg p-2">修复：{sceneLoopRuns[0].repairedScenes}</div>
            <div className="bg-slate-700/50 rounded-lg p-2">失败：{sceneLoopRuns[0].failedScenes}</div>
            <div className="bg-slate-700/50 rounded-lg p-2">合成：{sceneComposition ? "已完成" : "未完成"}</div>
          </div>
        )}

        {scenePlans.length === 0 ? (
          <div className="text-sm text-slate-500 text-center py-4 border border-dashed border-slate-700 rounded-lg">暂无场景计划。点击“场景级生成”会自动规划并生成本章。</div>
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
                <div key={plan.id} className="bg-slate-900/40 rounded-lg border border-slate-700 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-cyan-300">场景 {plan.sceneNo} · {plan.sceneType}</span>
                      <h3 className="font-medium text-slate-100">{plan.sceneTitle}</h3>
                    </div>
                    <span className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-300">{plan.status}</span>
                  </div>
                  <p className="text-sm text-slate-400">{plan.sceneGoal}</p>
                  <div className="grid sm:grid-cols-3 gap-2 text-xs text-slate-500">
                    <span>地点：{plan.location || "未指定"}</span>
                    <span>张力目标：{plan.tensionTarget}</span>
                    <span>爽点目标：{plan.coolPointTarget}</span>
                  </div>
                  {draft && <p className="text-sm text-slate-300 line-clamp-3 whitespace-pre-wrap">{draft.content}</p>}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button onClick={() => handleSceneAction(plan.sceneNo, "generate")} disabled={!!generating} className="px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 text-xs">
                      {generating === "scene-generate-" + plan.sceneNo ? "生成中..." : draft ? "重新生成场景" : "生成场景"}
                    </button>
                    <button onClick={() => handleSceneAction(plan.sceneNo, "validate")} disabled={!!generating || !draft} className="px-2.5 py-1.5 rounded bg-amber-700 hover:bg-amber-600 disabled:bg-slate-700 disabled:text-slate-500 text-xs">
                      {generating === "scene-validate-" + plan.sceneNo ? "校验中..." : "校验"}
                    </button>
                    <button onClick={() => handleSceneAction(plan.sceneNo, "repair")} disabled={!!generating || !latestValidation} className="px-2.5 py-1.5 rounded bg-indigo-700 hover:bg-indigo-600 disabled:bg-slate-700 disabled:text-slate-500 text-xs">
                      {generating === "scene-repair-" + plan.sceneNo ? "修复中..." : "修复"}
                    </button>
                    <button onClick={() => isExpanded ? setExpandedSceneNo(null) : loadSceneDetail(plan.sceneNo)} className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 border border-slate-700">
                      {isExpanded ? "收起详情" : "展开详情"}
                    </button>
                  </div>
                  {isExpanded && (
                    <div className="grid gap-3 lg:grid-cols-2 pt-2">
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
          <div className="bg-cyan-900/20 border border-cyan-700/30 rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-cyan-200">章节合成结果</h3>
              <span className="text-xs text-slate-500">{sceneComposition.wordCount} 字</span>
            </div>
            <p className="text-sm text-slate-300 line-clamp-5 whitespace-pre-wrap">{sceneComposition.composedContent}</p>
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
          <button onClick={() => setViewMode("single")} className={"px-4 py-1.5 rounded-lg text-sm transition " + (viewMode === "single" ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}>单页视图</button>
          <button onClick={() => setViewMode("compare")} className={"px-4 py-1.5 rounded-lg text-sm transition " + (viewMode === "compare" ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}>对比视图</button>
        </div>
      )}

      <section className="bg-slate-800/50 rounded-lg p-4 border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-300">版本历史 ({versions.length})</h2>
          <button onClick={() => setShowVersions(!showVersions)} className="text-xs text-indigo-400 hover:text-indigo-300">{showVersions ? "收起" : "展开"}</button>
        </div>
        {showVersions && versions.length === 0 && <p className="text-xs text-slate-500 text-center py-2">暂无版本记录</p>}
        {showVersions && versions.length > 0 && (
          <div className="space-y-2">
            {versions.map((version) => (
              <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 bg-slate-700/50 rounded-lg p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded text-xs bg-indigo-900/50 text-indigo-300">v{version.versionNo}</span>
                  <span className="px-1.5 py-0.5 rounded text-xs bg-slate-600/50 text-slate-300">{VERSION_LABELS[version.versionType] || version.versionType}</span>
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
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-lg p-6 border border-slate-600 max-w-md mx-4">
            <h2 className="text-lg font-semibold mb-3">确认恢复版本</h2>
            <p className="text-sm text-slate-400 mb-4">恢复会更新章节正文，并写入一条 RESTORED 版本记录。</p>
            <div className="flex gap-3">
              <button onClick={async () => { try { await api.restoreChapterVersion(id, no, restoreConfirm); setRestoreConfirm(null); await load() } catch (e: any) { setError(e.message) } }} className="flex-1 py-2 bg-amber-600 hover:bg-amber-500 rounded-lg text-sm font-medium transition">确认恢复</button>
              <button onClick={() => setRestoreConfirm(null)} className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-medium transition">取消</button>
            </div>
          </div>
        </div>
      )}

      {pipelineResult && (
        <section className="bg-emerald-900/20 rounded-lg p-4 border border-emerald-700/30 space-y-2">
          <h2 className="text-sm font-medium text-emerald-300">后处理执行结果</h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <ResultItem ok={pipelineResult.chapterVersionCreated} label="章节版本" />
            <ResultItem ok={pipelineResult.temporalStateUpdated} label="时间态" />
            <div className="text-slate-300">事件记录：{pipelineResult.eventLogCount} 条</div>
            <div className="text-slate-300">人物状态：{pipelineResult.characterStateCount} 条</div>
            <div className="text-slate-300">伏笔：{pipelineResult.foreshadowingCount} 条</div>
            <ResultItem ok={pipelineResult.snapshotCreated} label="快照" />
            <ResultItem ok={pipelineResult.liveStateCacheUpdated} label="实时缓存" />
            {pipelineResult.errors.length > 0 && <div className="text-red-400 col-span-2">错误：{pipelineResult.errors.join("; ")}</div>}
          </div>
          <button onClick={() => setPipelineResult(null)} className="text-xs text-slate-500 hover:text-slate-400">关闭</button>
        </section>
      )}

      <div className="space-y-2">
        {showReviewBtn && <button onClick={() => handleAction("review")} disabled={!!generating} className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-600 rounded-lg font-medium transition">{generating === "review" ? "自检中..." : "自检本章"}</button>}
        {showPolishBtn && <button onClick={() => handleAction("polish")} disabled={!!generating} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg font-medium transition">{generating === "polish" ? "润色中..." : "润色优化"}</button>}
        {showAcceptBtn && <button onClick={() => handleAction("accept")} disabled={!!generating} className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-600 rounded-lg font-medium transition">{generating === "accept" ? "接受中..." : "接受优化版"}</button>}
        {chapter.content && <button onClick={handleExperienceEvaluate} disabled={!!generating} className="w-full py-3 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 rounded-lg font-medium transition">{generating === "experience" ? "经验评分中..." : "生成 V2.5 经验评分"}</button>}
        {isFinal && !isPostProcessing && !isPostProcessFailed && <div className="text-center py-3 text-emerald-400 font-medium">章节已完成</div>}
      </div>
    </div>
  )
}

function ContentBlock({ title, content, tone, compact }: { title: string; content: string; tone?: "emerald"; compact?: boolean }) {
  return (
    <section className={(tone === "emerald" ? "bg-emerald-900/20 border-emerald-700/30" : "bg-slate-800/50 border-slate-700") + " rounded-lg p-5 border"}>
      <h2 className={(tone === "emerald" ? "text-emerald-300" : "text-indigo-300") + " text-lg font-semibold mb-3"}>{title}</h2>
      <div className={"text-sm text-slate-300 leading-relaxed whitespace-pre-wrap " + (compact ? "max-h-[70vh] overflow-y-auto" : "")}>{content || "暂无内容"}</div>
    </section>
  )
}

function ListBlock({ title, color, items }: { title: string; color: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className={"text-sm font-medium mb-2 " + color}>{title}</h3>
      <ul className="list-disc list-inside text-sm text-slate-400 space-y-1">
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
