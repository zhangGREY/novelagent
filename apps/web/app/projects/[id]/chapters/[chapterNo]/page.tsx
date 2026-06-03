"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"

const API = "http://localhost:3001/api"

export default function ChapterPage() {
  const { id, chapterNo } = useParams<{ id: string; chapterNo: string }>()
  const router = useRouter()
  const no = parseInt(chapterNo)
  const [chapter, setChapter] = useState<any>(null)
  const [review, setReview] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState("")
  const [error, setError] = useState("")

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch(API + "/projects/" + id + "/chapters/" + no)
      const data = await res.json()
      if (data.success) setChapter(data.data)
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [id, chapterNo])

  const handleAction = async (action: string) => {
    setGenerating(action); setError("")
    try {
      const res = await fetch(API + "/projects/" + id + "/chapters/" + no + "/" + action, { method: "POST" })
      const data = await res.json()
      if (!data.success) setError(data.error?.message || "操作失败")
      await load()
    } catch (e: any) { setError(e.message) }
    setGenerating("")
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{chapter?.title || ("第" + no + "章")}</h1>
        <button onClick={() => router.push("/projects/" + id + "/outline")} className="text-sm text-slate-400 hover:text-slate-200">返回大纲</button>
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {/* Chapter Content */}
      {chapter?.content && (
        <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
          <h2 className="text-lg font-semibold text-indigo-300 mb-3">正文</h2>
          <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{chapter.content}</div>
          {chapter.wordCount && <p className="text-xs text-slate-500 mt-3">字数：{chapter.wordCount}</p>}
        </section>
      )}

      {/* Polished Content */}
      {chapter?.polishedContent && (
        <section className="bg-emerald-900/20 rounded-xl p-5 border border-emerald-700/30">
          <h2 className="text-lg font-semibold text-emerald-300 mb-3">优化版</h2>
          <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{chapter.polishedContent}</div>
        </section>
      )}

      {/* Actions */}
      <div className="space-y-2">
        {chapter?.content && !chapter?.polishedContent && (
          <button onClick={() => handleAction("review")} disabled={!!generating} className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-600 rounded-lg font-medium transition">
            {generating === "review" ? "自检中..." : "自检本章"}
          </button>
        )}
        {chapter?.content && !chapter?.polishedContent && (
          <button onClick={() => handleAction("polish")} disabled={!!generating} className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg font-medium transition">
            {generating === "polish" ? "润色中..." : "润色优化"}
          </button>
        )}
        {chapter?.polishedContent && (
          <button onClick={() => handleAction("accept")} disabled={!!generating} className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-600 rounded-lg font-medium transition">
            接受优化版
          </button>
        )}
      </div>
    </div>
  )
}