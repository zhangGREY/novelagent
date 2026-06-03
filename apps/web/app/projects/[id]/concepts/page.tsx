"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { api } from "@/lib/api"

const QUICK_CONSTRAINTS = ["不要系统流", "主角更狠一点", "节奏更快", "减少感情线", "反派更有压迫感"]

export default function ConceptsPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [concepts, setConcepts] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState("")

  const loadConcepts = async () => {
    try { const data = await api.getConstraints(id); setConcepts(data as any[]) } catch {}
    try { const c = await (await fetch(`http://localhost:3001/api/projects/${id}/concepts`)).json(); setConcepts(c.data || []) } catch {}
  }

  useEffect(() => { loadConcepts() }, [id])

  const handleGenerate = async () => {
    setGenerating(true); setError("")
    try {
      const res = await fetch(`http://localhost:3001/api/projects/${id}/concepts/generate`, { method: 'POST' })
      const data = await res.json()
      if (data.success) { await loadConcepts() } else { setError(data.error?.message || "生成失败") }
    } catch (e: any) { setError(e.message) }
    setGenerating(false)
  }

  const handleSelect = async (conceptId: string) => {
    try {
      const res = await fetch(`http://localhost:3001/api/projects/${id}/concepts/${conceptId}/select`, { method: 'POST' })
      const data = await res.json()
      if (data.success) router.push(`/projects/${id}/outline`)
    } catch {}
  }

  const handleAddConstraint = async (content: string) => {
    await fetch(`http://localhost:3001/api/projects/${id}/constraints`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ constraintType: 'style', content }),
    })
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">选择创意方案</h1>
        <button onClick={() => router.push(`/projects/`)} className="text-sm text-slate-400 hover:text-slate-200">返回项目</button>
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
          {concepts.map((c: any, i: number) => (
            <div key={c.id} className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-indigo-300">方案 {i + 1}：{c.title}</h2>
                <span className="text-xs px-2 py-1 rounded bg-indigo-600/20 text-indigo-300">{c.sellingPoint}</span>
              </div>
              <p className="text-slate-300 text-sm">{c.logline}</p>
              <p className="text-slate-400 text-sm">{c.summary}</p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                <div>主角：{c.protagonistName || '-'} ({c.protagonistSetting || '-'})</div>
                <div>金手指：{c.goldenFinger || '-'}</div>
                <div>核心冲突：{c.mainConflict || '-'}</div>
                <div>节奏：{c.rhythm || '-'}</div>
              </div>
              {c.recommendedReason && <p className="text-green-400 text-xs">推荐：{c.recommendedReason}</p>}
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
        <button onClick={handleGenerate} disabled={generating} className="w-full py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-slate-300 transition">重新生成</button>
      )}
    </div>
  )
}
