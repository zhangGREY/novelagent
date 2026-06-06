"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiFetch } from "@/lib/api"

const OUTLINE_FIELDS = [
  { key: "chapterTitle", label: "章节标题", type: "text" },
  { key: "chapterGoal", label: "章节目标", type: "text" },
  { key: "mainEvent", label: "主要事件", type: "text" },
  { key: "conflict", label: "冲突", type: "text" },
  { key: "characterChange", label: "人物变化", type: "text" },
  { key: "foreshadowing", label: "伏笔", type: "text" },
  { key: "hook", label: "钩子", type: "text" },
  { key: "expectedWordCount", label: "预期字数", type: "number" },
] as const

export default function OutlinePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [setting, setSetting] = useState<any>(null)
  const [characters, setCharacters] = useState<any[]>([])
  const [outlines, setOutlines] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState("")
  const [error, setError] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Record<string, any>>({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [sData, cData, oData] = await Promise.all([
        apiFetch("/projects/" + id + "/settings"),
        apiFetch("/projects/" + id + "/characters"),
        apiFetch("/projects/" + id + "/outlines"),
      ])
      setSetting(sData as any)
      setCharacters((cData as any[]) || [])
      setOutlines((oData as any[]) || [])
    } catch { setError("加载失败") }
    setLoading(false)
  }, [id])

  useEffect(() => { load() }, [id, load])

  const gen = async (stage: string, label: string) => {
    setGenerating(label); setError("")
    try {
      await apiFetch("/projects/" + id + "/" + stage + "/generate", { method: "POST" })
      await load()
    } catch (e: any) { setError(e.message) }
    setGenerating("")
  }

  const extendOutlines = async () => {
    const startChapterNo = outlines.reduce((max, outline) => Math.max(max, Number(outline.chapterNo || 0)), 0) + 1
    setGenerating("扩展大纲"); setError("")
    try {
      await apiFetch("/projects/" + id + "/outlines/extend", {
        method: "POST",
        body: JSON.stringify({ startChapterNo, count: 30 }),
      })
      await load()
    } catch (e: any) { setError(e.message || "扩展大纲失败") }
    setGenerating("")
  }

  const genChapter = async () => {
    setGenerating("章节"); setError("")
    try {
      const data = await apiFetch<any>("/projects/" + id + "/chapters/generate", {
        method: "POST",
        body: JSON.stringify({ chapterNo: 1 }),
      })
      if (data) router.push("/projects/" + id + "/chapters/1")
    } catch (e: any) { setError(e.message) }
    setGenerating("")
  }

  const startEdit = (outline: any) => {
    setEditingId(outline.id)
    const form: Record<string, any> = {}
    OUTLINE_FIELDS.forEach((f) => { form[f.key] = outline[f.key] ?? "" })
    setEditForm(form)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditForm({})
  }

  const saveEdit = async (outlineId: string) => {
    try {
      await apiFetch("/projects/" + id + "/outlines/" + outlineId, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      })
      setEditingId(null)
      setEditForm({})
      await load()
    } catch (e: any) {
      setError(e.message || "保存失败")
    }
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

  if (error && !generating && !editingId) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-3">
      <p className="text-red-400">{error}</p>
      <button onClick={load} className="px-4 py-2 bg-slate-700 rounded-lg text-sm hover:bg-slate-600">重试</button>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">设定与大纲</h1>
        <button onClick={() => router.push("/projects/" + id)} className="text-sm text-slate-400 hover:text-slate-200">返回项目</button>
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {/* World Setting */}
      <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-indigo-300">世界观</h2>
          {!setting && <button onClick={() => gen("settings", "世界观")} disabled={!!generating} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm disabled:bg-slate-600">{generating === "世界观" ? "生成中..." : "生成世界观"}</button>}
        </div>
        {setting && (
          <div className="space-y-2 text-sm">
            <p><span className="text-slate-400">概述：</span>{setting.worldview}</p>
            {setting.powerSystem && <p><span className="text-slate-400">力量体系：</span>{setting.powerSystem}</p>}
            {setting.conflictSource && <p><span className="text-slate-400">核心冲突：</span>{setting.conflictSource}</p>}
          </div>
        )}
      </section>

      {/* Characters */}
      <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-indigo-300">人物</h2>
          {setting && characters.length === 0 && <button onClick={() => gen("characters", "人物")} disabled={!!generating} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm disabled:bg-slate-600">{generating === "人物" ? "生成中..." : "生成人物"}</button>}
        </div>
        {characters.length === 0 && setting && (
          <p className="text-sm text-slate-500 text-center py-4">暂无人物数据</p>
        )}
        {characters.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {characters.map((c: any) => (
              <div key={c.id} className="bg-slate-700/50 rounded-lg p-3 space-y-1">
                <div className="font-medium">{c.name} <span className="text-xs text-indigo-300">{c.role}</span></div>
                <div className="text-xs text-slate-400">{c.identity} · {c.personality}</div>
                <div className="text-xs text-slate-500">目标：{c.goal}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Outlines */}
      <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-indigo-300">大纲（已规划 {outlines.length} 章）</h2>
          <div className="flex gap-2">
            {characters.length > 0 && outlines.length === 0 && <button onClick={() => gen("outlines", "大纲")} disabled={!!generating} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm disabled:bg-slate-600">{generating === "大纲" ? "生成中..." : "生成大纲"}</button>}
            {outlines.length > 0 && <button onClick={extendOutlines} disabled={!!generating} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm disabled:bg-slate-600">{generating === "扩展大纲" ? "扩展中..." : "扩展后续30章"}</button>}
          </div>
        </div>
        {outlines.length === 0 && characters.length > 0 && (
          <p className="text-sm text-slate-500 text-center py-4">暂无大纲数据</p>
        )}
        {outlines.length > 0 && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {outlines.map((o: any) => (
              <div key={o.id} className="bg-slate-700/50 rounded-lg p-3">
                {editingId === o.id ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-indigo-300">编辑第{o.chapterNo}章</span>
                      <div className="flex gap-2">
                        <button onClick={() => saveEdit(o.id)} className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 rounded text-xs font-medium">保存</button>
                        <button onClick={cancelEdit} className="px-3 py-1 bg-slate-600 hover:bg-slate-500 rounded text-xs font-medium">取消</button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {OUTLINE_FIELDS.map((f) => (
                        <div key={f.key}>
                          <label className="block text-xs text-slate-400 mb-1">{f.label}</label>
                          <input
                            type={f.type}
                            value={editForm[f.key] ?? ""}
                            onChange={(e) => setEditForm({ ...editForm, [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value })}
                            className="w-full bg-slate-800 rounded px-2 py-1.5 text-sm border border-indigo-500/50 focus:border-indigo-400 outline-none text-slate-200"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="font-medium text-sm">第{o.chapterNo}章：{o.chapterTitle}</div>
                      <div className="text-xs text-slate-400 mt-1">{o.chapterGoal}</div>
                      {o.conflict && <div className="text-xs text-red-300 mt-0.5">冲突：{o.conflict}</div>}
                    </div>
                    <button onClick={() => startEdit(o)} className="text-xs text-indigo-400 hover:text-indigo-300 shrink-0">编辑</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Generate Chapter */}
      {outlines.length > 0 && (
        <button onClick={genChapter} disabled={!!generating} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg font-medium transition">
          {generating === "章节" ? "生成第一章中..." : "生成第一章"}
        </button>
      )}
    </div>
  )
}
