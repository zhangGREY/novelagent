"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiFetch } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"
import type { ConceptDto } from "@novel-agent/shared"

const QUICK_CONSTRAINTS = ["不要系统流", "主角更狠一点", "节奏更快", "减少感情线", "反派更有压迫感"]

export default function ConceptsPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [concepts, setConcepts] = useState<ConceptDto[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState("")

  const loadConcepts = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await apiFetch<ConceptDto[]>("/projects/" + id + "/concepts")
      setConcepts(data || [])
    } catch (e: unknown) {
      setError(getErrorMessage(e, "加载失败"))
    }
    setLoading(false)
  }, [id])

  useEffect(() => { loadConcepts() }, [id, loadConcepts])

  const handleGenerate = async () => {
    setGenerating(true); setError("")
    try {
      // If concepts already exist, reset to INIT first so generateConcepts can run
      if (concepts.length > 0) {
        await apiFetch("/projects/" + id + "/reset-to-stage", {
          method: "POST",
          body: JSON.stringify({ targetStage: "INIT" }),
        })
        setConcepts([])
      }
      await apiFetch("/projects/" + id + "/concepts/generate", { method: "POST" })
      await loadConcepts()
    } catch (e: unknown) { setError(getErrorMessage(e, "生成创意方案失败")) }
    setGenerating(false)
  }

  const handleResetToConcepts = async () => {
    if (!confirm("重新选择将清除当前世界观、人物和大纲数据，确定？")) return
    setGenerating(true); setError("")
    try {
      await apiFetch("/projects/" + id + "/reset-to-stage", {
        method: "POST",
        body: JSON.stringify({ targetStage: "CONCEPT_GENERATED" }),
      })
      await loadConcepts()
    } catch (e: unknown) { setError(getErrorMessage(e, "回退失败")) }
    setGenerating(false)
  }

  const handleSelect = async (conceptId: string) => {
    try {
      await apiFetch("/projects/" + id + "/concepts/" + conceptId + "/select", { method: "POST" })
      router.push("/projects/" + id + "/outline")
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "选择创意方案失败") }
  }

  const handleAddConstraint = async (content: string) => {
    await apiFetch("/projects/" + id + "/constraints", {
      method: "POST",
      body: JSON.stringify({ constraintType: "style", content }),
    })
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

  if (error && !generating && concepts.length === 0) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-3">
      <p className="text-red-400">{error}</p>
      <button onClick={loadConcepts} className="px-4 py-2 bg-slate-700 rounded-lg text-sm hover:bg-slate-600">重试</button>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">选择创意方案</h1>
        <button onClick={() => router.push("/projects/" + id)} className="text-sm text-slate-400 hover:text-slate-200">返回项目</button>
      </div>

      {concepts.length === 0 && !generating && (
        <div className="text-center py-12">
          <p className="text-slate-400 mb-4">还没有创意方案，让 AI 帮你构思</p>
          <button onClick={handleGenerate} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium">生成创意方案</button>
        </div>
      )}

      {generating && <div className="text-center py-12 text-indigo-400">AI 正在构思创意方案...</div>}
      {error && <p className="text-red-400 text-sm">{error}</p>}

      {concepts.length > 0 && (
        <div className="grid gap-4">
          {concepts.map((c, i) => (
              <div key={c.id} className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-indigo-300">方案 {i + 1}：{c.title}</h2>
                  <span className="text-xs px-2 py-1 rounded bg-indigo-600/20 text-indigo-300">{c.sellingPoint}</span>
                </div>
                <p className="text-slate-300 text-sm">{c.logline}</p>
                <p className="text-slate-400 text-sm">{c.summary}</p>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>主角：{c.protagonistName || "-"} {c.coreHook ? `(${c.coreHook})` : ""}</div>
                  <div>金手指：{c.goldenFinger || "-"}</div>
                  <div>核心冲突：{c.mainConflict || "-"}</div>
                  <div>节奏：{c.rhythm || "-"}</div>
                </div>
                {c.recommendedReason && <p className="text-green-400 text-xs">推荐：{c.recommendedReason}</p>}
                <div className="flex flex-wrap gap-2">
                  {c.targetAudience && <span className="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-400">读者：{c.targetAudience}</span>}
                  {c.differentiation && <span className="text-xs px-2 py-0.5 rounded bg-green-900/30 text-green-400">差异：{c.differentiation}</span>}
                  {Array.isArray(c.riskFlags) && c.riskFlags.length > 0 && c.riskFlags.map((flag: string) => (
                    <span key={flag} className="text-xs px-2 py-0.5 rounded bg-red-900/30 text-red-400">风险：{flag}</span>
                  ))}
                </div>
                <button onClick={() => handleSelect(c.id)} className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition">使用这个方案</button>
              </div>
          ))}
        </div>
      )}

      {concepts.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-slate-400">快捷约束</h3>
          <div className="flex flex-wrap gap-2">
            {QUICK_CONSTRAINTS.map((c) => (
              <button key={c} onClick={() => handleAddConstraint(c)} className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 text-slate-300 hover:bg-slate-600 transition">{c}</button>
            ))}
          </div>
        </div>
      )}

      {concepts.length > 0 && (
        <div className="space-y-3">
          <button
            onClick={() => { if (confirm("重新生成将清除已选概念和所有下游设定，确定？")) handleGenerate() }}
            disabled={generating}
            className="w-full py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-slate-300 transition"
          >
            重新生成创意方案
          </button>
          <button
            onClick={handleResetToConcepts}
            disabled={generating}
            className="w-full py-2 bg-slate-700/50 hover:bg-slate-600 rounded-lg text-sm text-amber-400/80 transition"
          >
            更换概念（回退到选择阶段）
          </button>
        </div>
      )}
    </div>
  )
}
