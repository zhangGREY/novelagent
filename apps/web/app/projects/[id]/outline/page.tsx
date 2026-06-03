"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"

const API = "http://localhost:3001/api"

export default function OutlinePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [setting, setSetting] = useState<any>(null)
  const [characters, setCharacters] = useState<any[]>([])
  const [outlines, setOutlines] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState("")
  const [error, setError] = useState("")

  const load = async () => {
    setLoading(true)
    try {
      const [sRes, cRes, oRes] = await Promise.all([
        fetch(API + "/projects/" + id + "/settings"),
        fetch(API + "/projects/" + id + "/characters"),
        fetch(API + "/projects/" + id + "/outlines"),
      ])
      const sData = await sRes.json()
      const cData = await cRes.json()
      const oData = await oRes.json()
      if (sData.success) setSetting(sData.data)
      if (cData.success) setCharacters(cData.data || [])
      if (oData.success) setOutlines(oData.data || [])
    } catch (e) { setError("加载失败") }
    setLoading(false)
  }

  useEffect(() => { load() }, [id])

  const gen = async (stage: string, label: string) => {
    setGenerating(label); setError("")
    try {
      const res = await fetch(API + "/projects/" + id + "/" + stage + "/generate", { method: "POST" })
      const data = await res.json()
      if (!data.success) { setError(data.error?.message || "生成失败") }
      await load()
    } catch (e: any) { setError(e.message) }
    setGenerating("")
  }

  const genChapter = async () => {
    setGenerating("章节"); setError("")
    try {
      const res = await fetch(API + "/projects/" + id + "/chapters/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapterNo: 1 }),
      })
      const data = await res.json()
      if (data.success) router.push("/projects/" + id + "/chapters/1")
      else setError(data.error?.message || "生成失败")
    } catch (e: any) { setError(e.message) }
    setGenerating("")
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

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
          <h2 className="text-lg font-semibold text-indigo-300">大纲（前30章）</h2>
          {characters.length > 0 && outlines.length === 0 && <button onClick={() => gen("outlines", "大纲")} disabled={!!generating} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm disabled:bg-slate-600">{generating === "大纲" ? "生成中..." : "生成大纲"}</button>}
        </div>
        {outlines.length > 0 && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {outlines.map((o: any) => (
              <div key={o.id} className="bg-slate-700/50 rounded-lg p-3">
                <div className="font-medium text-sm">第{o.chapterNo}章：{o.chapterTitle}</div>
                <div className="text-xs text-slate-400 mt-1">{o.chapterGoal}</div>
                {o.conflict && <div className="text-xs text-red-300 mt-0.5">冲突：{o.conflict}</div>}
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