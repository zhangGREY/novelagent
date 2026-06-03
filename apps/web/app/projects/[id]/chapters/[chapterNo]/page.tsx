"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"

const API = "http://localhost:3001/api"

const STATUS_BADGE: Record<string, { label: string; color: string }> = {
  DRAFT: { label: "草稿", color: "bg-slate-600/30 text-slate-300 border-slate-500/30" },
  CHAPTER_GENERATED: { label: "已生成", color: "bg-blue-600/20 text-blue-300 border-blue-500/30" },
  CHAPTER_REVIEWING: { label: "自检中", color: "bg-amber-600/20 text-amber-300 border-amber-500/30" },
  CHAPTER_REVIEWED: { label: "已自检", color: "bg-amber-600/20 text-amber-300 border-amber-500/30" },
  CHAPTER_POLISHING: { label: "润色中", color: "bg-indigo-600/20 text-indigo-300 border-indigo-500/30" },
  CHAPTER_POLISHED: { label: "已润色", color: "bg-indigo-600/20 text-indigo-300 border-indigo-500/30" },
  CHAPTER_POST_PROCESSING: { label: "后处理中", color: "bg-purple-600/20 text-purple-300 border-purple-500/30" },
  FINAL: { label: "已完成", color: "bg-emerald-600/20 text-emerald-300 border-emerald-500/30" },
  READY_FOR_NEXT_CHAPTER: { label: "已完成", color: "bg-emerald-600/20 text-emerald-300 border-emerald-500/30" },
}

const REVIEW_DIMENSIONS = [
  { key: "characterConsistency", label: "人物一致性" },
  { key: "worldConsistency", label: "世界观一致" },
  { key: "plotLogic", label: "情节逻辑" },
  { key: "rhythm", label: "节奏" },
  { key: "conflictStrength", label: "冲突强度" },
  { key: "sellingPointScore", label: "卖点分" },
  { key: "foreshadowing", label: "伏笔" },
  { key: "endingHook", label: "结尾钩子" },
]

function parseJson(raw: any) {
  if (!raw) return null
  try { return typeof raw === "string" ? JSON.parse(raw) : raw } catch { return null }
}

export default function ChapterPage() {
  const { id, chapterNo } = useParams<{ id: string; chapterNo: string }>()
  const router = useRouter()
  const no = parseInt(chapterNo)
  const [chapter, setChapter] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState("")
  const [error, setError] = useState("")
  const [reviewData, setReviewData] = useState<any>(null)
  const [polishData, setPolishData] = useState<any>(null)
  const [viewMode, setViewMode] = useState<"single" | "compare">("single")
  const [project, setProject] = useState<any>(null)
  const [allChapters, setAllChapters] = useState<any[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [chapterRes, logsRes, projectRes] = await Promise.all([
        fetch(API + "/projects/" + id + "/chapters/" + no),
        fetch(API + "/projects/" + id + "/logs"),
        fetch(API + "/projects/" + id),
      ])
      const chapterJson = await chapterRes.json()
      const logsJson = await logsRes.json()
      const projectJson = await projectRes.json()
      if (chapterJson.success) setChapter(chapterJson.data)
      if (projectJson.success) { setProject(projectJson.data); setAllChapters(projectJson.data.chapters || []) }

      if (logsJson.success && logsJson.data) {
        const logs: any[] = logsJson.data
        const reviewLogs = logs.filter((l: any) => l.stage === "review" && l.parsedResult)
        if (reviewLogs.length > 0) setReviewData(parseJson(reviewLogs[reviewLogs.length - 1].parsedResult))
        else setReviewData(null)
        const polishLogs = logs.filter((l: any) => l.stage === "polish" && l.parsedResult)
        if (polishLogs.length > 0) setPolishData(parseJson(polishLogs[polishLogs.length - 1].parsedResult))
        else setPolishData(null)
      }
    } catch { setError("加载失败") }
    setLoading(false)
  }, [id, no])

  useEffect(() => { load() }, [id, chapterNo, load])

  const handleAction = async (action: string) => {
    setGenerating(action); setError("")
    try {
      const res = await fetch(API + "/projects/" + id + "/chapters/" + no + "/" + action, { method: "POST" })
      const data = await res.json()
      if (!data.success) setError(data.error?.message || "操作失败")
      await load()
    } catch (e: any) { setError(e.message || "操作失败") }
    setGenerating("")
  }

  const handleRetryPostProcess = async () => {
    setGenerating("post-process"); setError("")
    try {
      const res = await fetch(API + "/projects/" + id + "/chapters/" + no + "/post-process", { method: "POST" })
      const data = await res.json()
      if (!data.success) setError(data.error?.message || "后处理失败")
      await load()
    } catch (e: any) { setError(e.message || "后处理失败") }
    setGenerating("")
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

  if (!chapter) return (
    <div className="flex flex-col items-center justify-center min-h-screen text-slate-400 gap-3">
      <p>章节不存在</p>
      <button onClick={() => router.push("/projects/" + id + "/outline")} className="text-sm text-indigo-400 hover:text-indigo-300">返回大纲</button>
    </div>
  )

  const status = chapter.status || "DRAFT"
  const badge = STATUS_BADGE[status] || STATUS_BADGE.DRAFT
  const showReviewBtn = status === "DRAFT" || status === "CHAPTER_GENERATED"
  const showPolishBtn = status === "CHAPTER_REVIEWED"
  const showAcceptBtn = status === "CHAPTER_POLISHED"
  const isFinal = status === "FINAL" || status === "READY_FOR_NEXT_CHAPTER"

  const problems: string[] = reviewData?.problems
    ? (Array.isArray(reviewData.problems) ? reviewData.problems : (typeof reviewData.problems === "string" ? reviewData.problems.split("\n").filter((s: string) => s.trim()) : []))
    : []
  const suggestions: string[] = reviewData?.suggestions
    ? (Array.isArray(reviewData.suggestions) ? reviewData.suggestions : (typeof reviewData.suggestions === "string" ? reviewData.suggestions.split("\n").filter((s: string) => s.trim()) : []))
    : []
  const improvements: string[] = polishData?.improvements
    ? (Array.isArray(polishData.improvements) ? polishData.improvements : (typeof polishData.improvements === "string" ? polishData.improvements.split("\n").filter((s: string) => s.trim()) : []))
    : []

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-5">
      {/* Header with Navigation */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.push("/projects/" + id)} className="text-sm text-slate-400 hover:text-slate-200">项目详情</button>
        <span className="text-slate-600">/</span>
        <h1 className="text-xl font-bold flex-1">第 {no} 章{chapter.title ? " " + chapter.title : ""}</h1>
        <span className={"px-2.5 py-1 rounded-full text-xs font-medium border " + badge.color}>{badge.label}</span>
      </div>

      {error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3"><p className="text-red-400 text-sm">{error}</p></div>}

      {/* Chapter Navigation */}
      {allChapters.length > 0 && (
        <div className="flex items-center justify-between bg-slate-800/50 rounded-xl p-3 border border-slate-700">
          <button onClick={() => no > 1 && router.push("/projects/" + id + "/chapters/" + (no - 1))} disabled={no <= 1}
            className={"px-4 py-2 rounded-lg text-sm transition " + (no > 1 ? "bg-slate-700 hover:bg-slate-600 text-slate-200" : "bg-slate-800 text-slate-600 cursor-not-allowed")}>
            上一章
          </button>
          <select value={no} onChange={(e) => router.push("/projects/" + id + "/chapters/" + e.target.value)}
            className="bg-slate-700 text-sm text-slate-200 rounded-lg px-3 py-2 border border-slate-600">
            {allChapters.map((ch: any) => (<option key={ch.chapterNo} value={ch.chapterNo}>第 {ch.chapterNo} 章</option>))}
          </select>
          <button onClick={() => no < allChapters.length && router.push("/projects/" + id + "/chapters/" + (no + 1))} disabled={no >= allChapters.length}
            className={"px-4 py-2 rounded-lg text-sm transition " + (no < allChapters.length ? "bg-slate-700 hover:bg-slate-600 text-slate-200" : "bg-slate-800 text-slate-600 cursor-not-allowed")}>
            下一章
          </button>
        </div>
      )}

      {/* V1.5: Generate Next Chapter & Batch */}
      {project?.status === "READY_FOR_NEXT_CHAPTER" && (
        <div className="space-y-3 bg-slate-800/50 rounded-xl p-4 border border-indigo-700/30">
          <h3 className="text-sm font-medium text-indigo-300">继续创作</h3>
          <div className="flex gap-2">
            <button onClick={async () => {
              setGenerating("next"); setError("")
              try {
                const res = await fetch(API + "/projects/" + id + "/chapters/next", { method: "POST" })
                const data = await res.json()
                if (data.success) router.push("/projects/" + id + "/chapters/" + data.data.chapterNo)
                else setError(data.error?.message || "生成失败")
              } catch (e: any) { setError(e.message || "生成失败") }
              setGenerating("")
            }} disabled={!!generating}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">
              {generating === "next" ? "生成下一章中..." : "生成下一章"}
            </button>
          </div>
          <div className="flex gap-2">
            {[1, 3, 5].map((count) => (
              <button key={count} onClick={async () => {
                if (!confirm("批量生成" + count + "章会自动接受每章优化版并继续生成。是否继续？")) return
                setGenerating("batch-" + count); setError("")
                try {
                  const res = await fetch(API + "/projects/" + id + "/chapters/batch", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ count, autoAcceptPolished: true }),
                  })
                  const data = await res.json()
                  if (data.success && data.data.length > 0) router.push("/projects/" + id + "/chapters/" + data.data[data.data.length - 1].chapterNo)
                  else setError(data.error?.message || "批量生成失败")
                } catch (e: any) { setError(e.message || "批量生成失败") }
                setGenerating("")
              }} disabled={!!generating}
                className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">
                {generating === "batch-" + count ? "生成中..." : "连续" + count + "章"}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Post-processing Status */}
      {project?.status === "CHAPTER_POST_PROCESSING" && (
        <div className="bg-purple-900/20 border border-purple-700/30 rounded-xl p-4 text-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-500 mx-auto mb-2"></div>
          <p className="text-purple-300 text-sm">正在处理后处理（摘要/事件/人物状态/伏笔）...</p>
        </div>
      )}

      {/* Review Section */}
      {reviewData && (
        <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-amber-300">自检结果{reviewData.overallScore ? " " + reviewData.overallScore + "/10" : ""}</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {REVIEW_DIMENSIONS.map((dim) => {
              const val = reviewData[dim.key]
              if (!val) return null
              const score = typeof val === "object" ? val.score : val
              return (
                <div key={dim.key} className="bg-slate-700/50 rounded-lg p-3 text-center">
                  <div className="text-xs text-slate-400 mb-1">{dim.label}</div>
                  <div className="text-lg font-semibold text-amber-300">{score || "-"}</div>
                </div>
              )
            })}
          </div>
          {problems.length > 0 && (
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-red-300">问题汇总</h3>
              <ul className="list-disc list-inside text-xs text-slate-400 space-y-0.5">
                {problems.map((p: string, i: number) => <li key={i}>{p}</li>)}
              </ul>
            </div>
          )}
          {suggestions.length > 0 && (
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-emerald-300">建议汇总</h3>
              <ul className="list-disc list-inside text-xs text-slate-400 space-y-0.5">
                {suggestions.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Content Display */}
      {viewMode === "single" ? (
        <div className="space-y-4">
          {chapter?.content && (
            <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
              <h2 className="text-lg font-semibold text-indigo-300 mb-3">正文</h2>
              <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{chapter.content}</div>
              {chapter.wordCount && <p className="text-xs text-slate-500 mt-3">字数：{chapter.wordCount}</p>}
            </section>
          )}
          {chapter?.polishedContent && (
            <section className="bg-emerald-900/20 rounded-xl p-5 border border-emerald-700/30 space-y-3">
              <h2 className="text-lg font-semibold text-emerald-300 mb-3">优化版</h2>
              <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{chapter.polishedContent}</div>
              {improvements.length > 0 && (
                <div className="pt-2 border-t border-emerald-700/30 space-y-1">
                  <h3 className="text-sm font-medium text-emerald-300">改进点</h3>
                  <ul className="list-disc list-inside text-xs text-slate-400 space-y-0.5">
                    {improvements.map((imp: string, i: number) => <li key={i}>{imp}</li>)}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
            <h2 className="text-lg font-semibold text-indigo-300 mb-3">原文</h2>
            <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap max-h-[70vh] overflow-y-auto">{chapter?.content || ""}</div>
          </div>
          <div className="bg-emerald-900/20 rounded-xl p-5 border border-emerald-700/30">
            <h2 className="text-lg font-semibold text-emerald-300 mb-3">优化版</h2>
            <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap max-h-[70vh] overflow-y-auto">{chapter?.polishedContent || "暂无优化版"}</div>
          </div>
        </div>
      )}

      {/* View Mode Toggle */}
      {chapter?.polishedContent && (
        <div className="flex justify-center gap-2">
          <button onClick={() => setViewMode("single")} className={"px-4 py-1.5 rounded-lg text-sm transition " + (viewMode === "single" ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}>单页视图</button>
          <button onClick={() => setViewMode("compare")} className={"px-4 py-1.5 rounded-lg text-sm transition " + (viewMode === "compare" ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}>对比视图</button>
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-2">
        {showReviewBtn && (<button onClick={() => handleAction("review")} disabled={!!generating} className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-600 rounded-lg font-medium transition">{generating === "review" ? "自检中..." : "自检本章"}</button>)}
        {showPolishBtn && (<button onClick={() => handleAction("polish")} disabled={!!generating} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg font-medium transition">{generating === "polish" ? "润色中..." : "润色优化"}</button>)}
        {showAcceptBtn && (<button onClick={() => handleAction("accept")} disabled={!!generating} className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-600 rounded-lg font-medium transition">{generating === "accept" ? "接受中..." : "接受优化版"}</button>)}
        {isFinal && project?.status === "CHAPTER_POST_PROCESSING" && (<div className="text-center py-2 text-purple-400 text-sm">后处理中...</div>)}
        {isFinal && project?.status !== "CHAPTER_POST_PROCESSING" && (<div className="text-center py-3 text-emerald-400 font-medium">章节已完成</div>)}
      </div>
    </div>
  )
}
